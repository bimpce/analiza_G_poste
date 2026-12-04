import type {
  GmailProfile,
  MonthlyVolume,
  RecentSubject,
  ScanConfig,
  ScanProgress,
  ScanSnapshot,
  SenderRecord,
} from '../types/gmail';
import { parseFromHeader } from '../utils/emailParser';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';
const LIST_PAGE_SIZE = 500;
const WORKER_CONCURRENCY = 14;
const DEFAULT_MIN_INTERVAL_MS = 26; // ~38 req/s (190 quota units/s, safely below 250 units/user/s)
const MAX_RETRIES = 5;
const CONSECUTIVE_OLDER_THRESHOLD = 100;

export class GmailApiError extends Error {
  status: number;
  reason: string;

  constructor(status: number, reason: string, message: string) {
    super(message);
    this.name = 'GmailApiError';
    this.status = status;
    this.reason = reason;
  }
}

interface GmailErrorPayload {
  error?: {
    code?: number;
    message?: string;
    errors?: Array<{ reason?: string; message?: string }>;
  };
}

interface GmailListResponse {
  messages?: Array<{ id: string; threadId: string }>;
  nextPageToken?: string;
  resultSizeEstimate?: number;
}

interface GmailMessageMetadataResponse {
  id: string;
  labelIds?: string[];
  internalDate?: string;
  payload?: {
    headers?: Array<{ name?: string; value?: string }>;
  };
}

interface MutableSender {
  email: string;
  domain: string;
  displayNames: Map<string, number>;
  count: number;
  unreadCount: number;
  firstSeenMs: number;
  lastSeenMs: number;
  labels: Set<string>;
  recentSubjects: RecentSubject[];
}

function isRateLimitError(status: number, reason: string): boolean {
  if (status === 429) return true;
  if (
    status === 403 &&
    (reason === 'rateLimitExceeded' ||
      reason === 'userRateLimitExceeded' ||
      reason === 'dailyLimitExceeded')
  ) {
    return true;
  }
  return false;
}

function isTransientError(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

async function parseErrorResponse(res: Response): Promise<GmailApiError> {
  let reason = '';
  let rawMessage = res.statusText || `HTTP ${res.status}`;
  try {
    const body = (await res.json()) as GmailErrorPayload;
    reason = body.error?.errors?.[0]?.reason ?? '';
    rawMessage = body.error?.message ?? rawMessage;
  } catch {
    // Ignore non-JSON error bodies
  }
  return new GmailApiError(res.status, reason, rawMessage);
}

export function describeGmailError(err: unknown): string {
  if (err instanceof GmailApiError) {
    if (err.status === 401) {
      return 'Prijavna seja je potekla. Ponovno se prijavi za nadaljevanje od trenutne točke.';
    }
    if (err.status === 403) {
      if (err.reason === 'insufficientPermissions' || err.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT') {
        return 'Manjka dovoljenje za branje metapodatkov Gmaila. Pri prijavi označi dovoljenje za ogled metapodatkov sporočil.';
      }
      if (err.reason === 'accessNotConfigured') {
        return 'Gmail API še ni aktiven za ta projekt. Počakaj trenutek in poskusi znova.';
      }
      if (isRateLimitError(err.status, err.reason)) {
        return 'Dosežena je bila začasna omejitev hitrosti Gmaila. Počakaj nekaj sekund in nadaljuj zajem.';
      }
      return `Dostop do Gmaila je bil zavrnjen (${err.message}).`;
    }
    return `Napaka Gmail API (${err.status}): ${err.message}`;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Pri branju podatkov iz Gmaila je prišlo do nepričakovane napake.';
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfile> {
  const res = await fetch(`${GMAIL_API_BASE}/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  return (await res.json()) as GmailProfile;
}

export function resolveCutoffMs(config: ScanConfig): number | null {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  switch (config.dateCutoff) {
    case '30d':
      return now - 30 * dayMs;
    case '90d':
      return now - 90 * dayMs;
    case '1y':
      return now - 365 * dayMs;
    case '2y':
      return now - 730 * dayMs;
    case 'custom': {
      if (!config.customCutoffDate) return null;
      const parsed = Date.parse(`${config.customCutoffDate}T00:00:00`);
      return Number.isFinite(parsed) ? parsed : null;
    }
    case 'all':
    default:
      return null;
  }
}

export function createInitialProgress(estimatedTotal = 0): ScanProgress {
  return {
    status: 'idle',
    listedCount: 0,
    processedCount: 0,
    receivedCount: 0,
    skippedSentOrDraft: 0,
    skippedOlder: 0,
    failedCount: 0,
    estimatedTotal,
    uniqueSenders: 0,
    messagesPerSecond: 0,
    rateLimitBackoffMs: 0,
    startedAtMs: null,
    completedAtMs: null,
    errorMessage: null,
    hasMorePages: false,
    stoppedByCutoff: false,
    stoppedByLimit: false,
  };
}

export class GmailAllMailScanner {
  private onSnapshot: (snapshot: ScanSnapshot) => void;
  private abortController: AbortController | null = null;
  private running = false;
  private pauseRequested = false;
  private stopRequested = false;

  private accessToken = '';
  private config: ScanConfig = {
    includeSent: false,
    includeSpamTrash: false,
    dateCutoff: 'all',
    customCutoffDate: '',
    maxMessages: null,
  };
  private cutoffMs: number | null = null;

  private sendersMap = new Map<string, MutableSender>();
  private monthlyMap = new Map<string, number>();
  private processedIds = new Set<string>();
  private pendingIds: string[] = [];
  private nextPageToken: string | undefined = undefined;
  private reachedEndOfList = false;
  private consecutiveOlder = 0;

  // Rate limiting & adaptive backoff
  private minIntervalMs = DEFAULT_MIN_INTERVAL_MS;
  private nextSlotMs = 0;
  private backoffUntilMs = 0;
  private consecutiveRateLimits = 0;

  // Throughput tracking (rolling window of processed timestamps)
  private recentProcessedTimestamps: number[] = [];
  private lastEmitMs = 0;

  private progress: ScanProgress = createInitialProgress();

  constructor(onSnapshot: (snapshot: ScanSnapshot) => void) {
    this.onSnapshot = onSnapshot;
  }

  public start(
    accessToken: string,
    config: ScanConfig,
    estimatedTotal: number
  ): void {
    this.abortInFlight();
    this.resetInternalState(estimatedTotal);
    this.accessToken = accessToken;
    this.config = { ...config };
    this.cutoffMs = resolveCutoffMs(config);
    this.progress.status = 'scanning';
    this.progress.startedAtMs = Date.now();
    this.progress.hasMorePages = true;
    this.emit(true);
    void this.runLoop();
  }

  public pause(): void {
    if (!this.running) return;
    this.pauseRequested = true;
    this.abortController?.abort();
  }

  public resume(accessToken: string): void {
    if (this.running) return;
    if (
      this.progress.status !== 'paused' &&
      this.progress.status !== 'auth_expired' &&
      this.progress.status !== 'error'
    ) {
      return;
    }
    this.accessToken = accessToken;
    this.pauseRequested = false;
    this.stopRequested = false;
    this.progress.status = 'scanning';
    this.progress.errorMessage = null;
    this.progress.rateLimitBackoffMs = 0;
    this.backoffUntilMs = 0;
    this.consecutiveRateLimits = 0;
    if (!this.progress.startedAtMs) {
      this.progress.startedAtMs = Date.now();
    }
    this.emit(true);
    void this.runLoop();
  }

  public stop(): void {
    if (this.running) {
      this.stopRequested = true;
      this.abortController?.abort();
    } else if (
      this.progress.status === 'paused' ||
      this.progress.status === 'auth_expired' ||
      this.progress.status === 'error'
    ) {
      this.progress.status = 'stopped';
      this.progress.completedAtMs = Date.now();
      this.progress.rateLimitBackoffMs = 0;
      this.progress.messagesPerSecond = 0;
      this.emit(true);
    }
  }

  public reset(estimatedTotal = 0): void {
    this.abortInFlight();
    this.resetInternalState(estimatedTotal);
    this.emit(true);
  }

  public destroy(): void {
    this.stopRequested = true;
    this.abortInFlight();
  }

  private abortInFlight(): void {
    this.abortController?.abort();
    this.abortController = null;
    this.running = false;
  }

  private resetInternalState(estimatedTotal: number): void {
    this.sendersMap.clear();
    this.monthlyMap.clear();
    this.processedIds.clear();
    this.pendingIds = [];
    this.nextPageToken = undefined;
    this.reachedEndOfList = false;
    this.consecutiveOlder = 0;
    this.pauseRequested = false;
    this.stopRequested = false;
    this.minIntervalMs = DEFAULT_MIN_INTERVAL_MS;
    this.nextSlotMs = 0;
    this.backoffUntilMs = 0;
    this.consecutiveRateLimits = 0;
    this.recentProcessedTimestamps = [];
    this.lastEmitMs = 0;
    this.progress = createInitialProgress(estimatedTotal);
  }

  private async sleep(ms: number, signal: AbortSignal): Promise<void> {
    if (ms <= 0) return;
    await new Promise<void>((resolve, reject) => {
      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      const timer = window.setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  private async acquireRateSlot(signal: AbortSignal): Promise<void> {
    while (true) {
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const now = Date.now();
      if (this.backoffUntilMs > now) {
        this.progress.rateLimitBackoffMs = this.backoffUntilMs - now;
        this.emit(false);
        await this.sleep(Math.min(this.backoffUntilMs - now, 500), signal);
        continue;
      }
      if (this.progress.rateLimitBackoffMs !== 0) {
        this.progress.rateLimitBackoffMs = 0;
      }
      if (now >= this.nextSlotMs) {
        this.nextSlotMs = now + this.minIntervalMs;
        return;
      }
      const wait = this.nextSlotMs - now;
      this.nextSlotMs += this.minIntervalMs;
      await this.sleep(wait, signal);
      return;
    }
  }

  private triggerBackoff(attempt: number): void {
    this.consecutiveRateLimits += 1;
    // Gently adapt pacing downward if Gmail throttles
    this.minIntervalMs = Math.min(120, Math.round(this.minIntervalMs * 1.18 + 3));
    const baseMs = Math.min(16000, 1000 * Math.pow(2, attempt));
    const jitter = Math.floor(Math.random() * 450);
    const target = Date.now() + baseMs + jitter;
    if (target > this.backoffUntilMs) {
      this.backoffUntilMs = target;
    }
    this.progress.rateLimitBackoffMs = Math.max(0, this.backoffUntilMs - Date.now());
    this.emit(false);
  }

  private recordSuccessPacing(): void {
    if (this.consecutiveRateLimits > 0) {
      this.consecutiveRateLimits = Math.max(0, this.consecutiveRateLimits - 1);
    }
    if (this.minIntervalMs > DEFAULT_MIN_INTERVAL_MS) {
      this.minIntervalMs = Math.max(DEFAULT_MIN_INTERVAL_MS, this.minIntervalMs - 0.15);
    }
  }

  private async fetchWithRetry<T>(url: string, signal: AbortSignal): Promise<T | null> {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      await this.acquireRateSlot(signal);
      let res: Response;
      try {
        res = await fetch(url, {
          headers: { Authorization: `Bearer ${this.accessToken}` },
          signal,
        });
      } catch (err) {
        if (signal.aborted) {
          throw err;
        }
        if (attempt < MAX_RETRIES) {
          this.triggerBackoff(attempt);
          continue;
        }
        throw err;
      }

      if (res.ok) {
        this.recordSuccessPacing();
        return (await res.json()) as T;
      }

      if (res.status === 404) {
        // Message deleted or moved mid-scan
        return null;
      }

      const apiErr = await parseErrorResponse(res);

      if (apiErr.status === 401) {
        throw apiErr;
      }

      if (
        (isRateLimitError(apiErr.status, apiErr.reason) || isTransientError(apiErr.status)) &&
        attempt < MAX_RETRIES
      ) {
        this.triggerBackoff(attempt);
        continue;
      }

      throw apiErr;
    }
    return null;
  }

  private async fetchNextListPage(signal: AbortSignal): Promise<boolean> {
    if (this.reachedEndOfList) return false;
    if (
      this.config.maxMessages !== null &&
      this.progress.listedCount >= this.config.maxMessages
    ) {
      this.reachedEndOfList = true;
      this.progress.hasMorePages = false;
      return false;
    }

    const remaining =
      this.config.maxMessages !== null
        ? Math.max(1, this.config.maxMessages - this.progress.listedCount)
        : LIST_PAGE_SIZE;
    const pageSize = Math.min(LIST_PAGE_SIZE, remaining);

    // IMPORTANT: Never pass `q` parameter when using `gmail.metadata` scope.
    const params = new URLSearchParams({
      maxResults: String(pageSize),
      includeSpamTrash: this.config.includeSpamTrash ? 'true' : 'false',
    });
    if (this.nextPageToken) {
      params.set('pageToken', this.nextPageToken);
    }

    const data = await this.fetchWithRetry<GmailListResponse>(
      `${GMAIL_API_BASE}/messages?${params.toString()}`,
      signal
    );

    const messages = data?.messages ?? [];
    for (const item of messages) {
      if (
        this.config.maxMessages !== null &&
        this.progress.listedCount >= this.config.maxMessages
      ) {
        break;
      }
      if (!this.processedIds.has(item.id)) {
        this.pendingIds.push(item.id);
        this.progress.listedCount += 1;
      }
    }

    this.nextPageToken = data?.nextPageToken;
    if (!this.nextPageToken || messages.length === 0) {
      this.reachedEndOfList = true;
      this.progress.hasMorePages = false;
      this.progress.estimatedTotal = this.progress.listedCount;
    } else if (
      this.config.maxMessages !== null &&
      this.progress.listedCount >= this.config.maxMessages
    ) {
      this.reachedEndOfList = true;
      this.progress.hasMorePages = false;
      this.progress.estimatedTotal = this.progress.listedCount;
      this.progress.stoppedByLimit = true;
    } else {
      this.progress.hasMorePages = true;
      if (this.progress.listedCount > this.progress.estimatedTotal) {
        this.progress.estimatedTotal = this.progress.listedCount;
      }
    }

    this.emit(false);
    return messages.length > 0;
  }

  private ingestMessage(msg: GmailMessageMetadataResponse): void {
    const labelIds = msg.labelIds ?? [];

    // Always exclude drafts
    if (labelIds.includes('DRAFT')) {
      this.progress.skippedSentOrDraft += 1;
      return;
    }

    // Exclude sent-only messages unless the user opted to include them.
    // Self-sent emails that also landed in INBOX remain counted as received.
    if (
      !this.config.includeSent &&
      labelIds.includes('SENT') &&
      !labelIds.includes('INBOX')
    ) {
      this.progress.skippedSentOrDraft += 1;
      return;
    }

    const headers = msg.payload?.headers ?? [];
    let fromRaw = '';
    let dateRaw = '';
    let subjectRaw = '';

    for (const h of headers) {
      const name = h.name?.toLowerCase();
      if (name === 'from') fromRaw = h.value ?? '';
      else if (name === 'date') dateRaw = h.value ?? '';
      else if (name === 'subject') subjectRaw = h.value ?? '';
    }

    let timestampMs = msg.internalDate ? Number(msg.internalDate) : NaN;
    if (!Number.isFinite(timestampMs) && dateRaw) {
      timestampMs = Date.parse(dateRaw);
    }
    if (!Number.isFinite(timestampMs)) {
      timestampMs = 0;
    }

    if (this.cutoffMs !== null && timestampMs > 0) {
      if (timestampMs < this.cutoffMs) {
        this.progress.skippedOlder += 1;
        this.consecutiveOlder += 1;
        if (this.consecutiveOlder >= CONSECUTIVE_OLDER_THRESHOLD) {
          this.progress.stoppedByCutoff = true;
        }
        return;
      } else {
        this.consecutiveOlder = 0;
      }
    }

    const parsed = parseFromHeader(fromRaw);
    const isUnread = labelIds.includes('UNREAD');

    this.progress.receivedCount += 1;

    // Update monthly timeline bucket
    if (timestampMs > 0) {
      const d = new Date(timestampMs);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      this.monthlyMap.set(monthKey, (this.monthlyMap.get(monthKey) ?? 0) + 1);
    }

    let entry = this.sendersMap.get(parsed.email);
    if (!entry) {
      entry = {
        email: parsed.email,
        domain: parsed.domain,
        displayNames: new Map<string, number>(),
        count: 0,
        unreadCount: 0,
        firstSeenMs: timestampMs,
        lastSeenMs: timestampMs,
        labels: new Set<string>(),
        recentSubjects: [],
      };
      this.sendersMap.set(parsed.email, entry);
      this.progress.uniqueSenders = this.sendersMap.size;
    }

    entry.count += 1;
    if (isUnread) entry.unreadCount += 1;

    if (parsed.displayName) {
      entry.displayNames.set(
        parsed.displayName,
        (entry.displayNames.get(parsed.displayName) ?? 0) + 1
      );
    }

    if (timestampMs > 0) {
      if (entry.firstSeenMs === 0 || timestampMs < entry.firstSeenMs) {
        entry.firstSeenMs = timestampMs;
      }
      if (timestampMs > entry.lastSeenMs) {
        entry.lastSeenMs = timestampMs;
      }
    }

    for (const lbl of labelIds) {
      if (entry.labels.size < 16) {
        entry.labels.add(lbl);
      }
    }

    const cleanSubject = subjectRaw.trim() || '(brez zadeve)';
    if (
      entry.recentSubjects.length < 5 ||
      timestampMs > entry.recentSubjects[entry.recentSubjects.length - 1].dateMs
    ) {
      entry.recentSubjects.push({
        subject: cleanSubject.slice(0, 180),
        dateMs: timestampMs,
        unread: isUnread,
      });
      entry.recentSubjects.sort((a, b) => b.dateMs - a.dateMs);
      if (entry.recentSubjects.length > 5) {
        entry.recentSubjects.length = 5;
      }
    }
  }

  private async runLoop(): Promise<void> {
    this.running = true;
    const controller = new AbortController();
    this.abortController = controller;
    const { signal } = controller;

    let fatalError: unknown = null;

    try {
      while (!signal.aborted && !this.progress.stoppedByCutoff) {
        if (this.pendingIds.length === 0) {
          if (this.reachedEndOfList) break;
          await this.fetchNextListPage(signal);
          if (this.pendingIds.length === 0) break;
        }

        const workers: Array<Promise<void>> = [];
        for (let i = 0; i < WORKER_CONCURRENCY; i++) {
          workers.push(
            (async () => {
              while (!signal.aborted && !this.progress.stoppedByCutoff) {
                const id = this.pendingIds.shift();
                if (!id) break;
                if (this.processedIds.has(id)) continue;

                const url = `${GMAIL_API_BASE}/messages/${encodeURIComponent(
                  id
                )}?format=metadata&metadataHeaders=From&metadataHeaders=Date&metadataHeaders=Subject&fields=id,labelIds,internalDate,payload/headers`;

                try {
                  const msg = await this.fetchWithRetry<GmailMessageMetadataResponse>(
                    url,
                    signal
                  );
                  this.processedIds.add(id);
                  this.progress.processedCount += 1;
                  this.recordThroughputTick();
                  if (msg) {
                    this.ingestMessage(msg);
                  }
                  this.emit(false);
                } catch (err) {
                  if (signal.aborted) {
                    // Put ID back so resume picks it up seamlessly
                    this.pendingIds.unshift(id);
                    return;
                  }
                  if (err instanceof GmailApiError) {
                    if (
                      err.status === 401 ||
                      (err.status === 403 && !isRateLimitError(err.status, err.reason))
                    ) {
                      this.pendingIds.unshift(id);
                      fatalError = err;
                      controller.abort();
                      return;
                    }
                  }
                  // Non-fatal single-message failure after retries
                  this.processedIds.add(id);
                  this.progress.processedCount += 1;
                  this.progress.failedCount += 1;
                  this.emit(false);
                }
              }
            })()
          );
        }

        await Promise.all(workers);

        if (this.progress.stoppedByCutoff) {
          this.pendingIds = [];
          this.reachedEndOfList = true;
          this.progress.hasMorePages = false;
          this.progress.estimatedTotal = this.progress.processedCount;
          break;
        }
      }
    } catch (err) {
      if (!signal.aborted) {
        fatalError = err;
      }
    } finally {
      this.running = false;
      this.abortController = null;
      this.progress.messagesPerSecond = 0;
      this.progress.rateLimitBackoffMs = 0;

      if (fatalError instanceof GmailApiError && fatalError.status === 401) {
        this.progress.status = 'auth_expired';
        this.progress.errorMessage = describeGmailError(fatalError);
      } else if (fatalError) {
        this.progress.status = 'error';
        this.progress.errorMessage = describeGmailError(fatalError);
      } else if (this.stopRequested) {
        this.progress.status = 'stopped';
        this.progress.completedAtMs = Date.now();
      } else if (this.pauseRequested) {
        this.progress.status = 'paused';
      } else {
        this.progress.status = 'completed';
        this.progress.completedAtMs = Date.now();
        this.progress.estimatedTotal = Math.max(
          this.progress.processedCount,
          this.progress.listedCount
        );
      }

      this.emit(true);
    }
  }

  private recordThroughputTick(): void {
    const now = Date.now();
    this.recentProcessedTimestamps.push(now);
    const windowMs = 4000;
    while (
      this.recentProcessedTimestamps.length > 0 &&
      now - this.recentProcessedTimestamps[0] > windowMs
    ) {
      this.recentProcessedTimestamps.shift();
    }
    const spanSec =
      this.recentProcessedTimestamps.length > 1
        ? Math.max(0.5, (now - this.recentProcessedTimestamps[0]) / 1000)
        : 1;
    this.progress.messagesPerSecond = Math.round(
      this.recentProcessedTimestamps.length / spanSec
    );
  }

  private emit(force: boolean): void {
    const now = Date.now();
    const minEmitGap = this.sendersMap.size > 5000 ? 600 : 280;
    if (!force && now - this.lastEmitMs < minEmitGap) {
      return;
    }
    this.lastEmitMs = now;

    const senders: SenderRecord[] = [];
    for (const entry of this.sendersMap.values()) {
      const displayNames = Array.from(entry.displayNames.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

      senders.push({
        email: entry.email,
        domain: entry.domain,
        primaryName: displayNames[0]?.name ?? '',
        displayNames,
        count: entry.count,
        unreadCount: entry.unreadCount,
        firstSeenMs: entry.firstSeenMs,
        lastSeenMs: entry.lastSeenMs,
        labels: Array.from(entry.labels),
        recentSubjects: [...entry.recentSubjects],
      });
    }

    const monthly: MonthlyVolume[] = Array.from(this.monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));

    this.onSnapshot({
      progress: { ...this.progress },
      senders,
      monthly,
    });
  }
}
