export interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
  historyId: string;
}

export type DateCutoffPreset = 'all' | '30d' | '90d' | '1y' | '2y' | 'custom';

export interface ScanConfig {
  includeSent: boolean;
  includeSpamTrash: boolean;
  dateCutoff: DateCutoffPreset;
  customCutoffDate: string; // YYYY-MM-DD when dateCutoff === 'custom'
  maxMessages: number | null; // null = all messages
}

export type ScanStatus =
  | 'idle'
  | 'scanning'
  | 'paused'
  | 'completed'
  | 'stopped'
  | 'error'
  | 'auth_expired';

export interface ScanProgress {
  status: ScanStatus;
  listedCount: number;
  processedCount: number;
  receivedCount: number;
  skippedSentOrDraft: number;
  skippedOlder: number;
  failedCount: number;
  estimatedTotal: number;
  uniqueSenders: number;
  messagesPerSecond: number;
  rateLimitBackoffMs: number;
  startedAtMs: number | null;
  completedAtMs: number | null;
  errorMessage: string | null;
  hasMorePages: boolean;
  stoppedByCutoff: boolean;
  stoppedByLimit: boolean;
}

export interface DisplayNameEntry {
  name: string;
  count: number;
}

export interface RecentSubject {
  subject: string;
  dateMs: number;
  unread: boolean;
}

export interface SenderRecord {
  email: string;
  domain: string;
  primaryName: string;
  displayNames: DisplayNameEntry[];
  count: number;
  unreadCount: number;
  firstSeenMs: number;
  lastSeenMs: number;
  labels: string[];
  recentSubjects: RecentSubject[];
}

export interface DomainRecord {
  domain: string;
  totalCount: number;
  unreadCount: number;
  uniqueAddresses: number;
  topEmail: string;
  topEmailCount: number;
  firstSeenMs: number;
  lastSeenMs: number;
}

export interface MonthlyVolume {
  month: string; // YYYY-MM
  count: number;
}

export interface ScanSnapshot {
  progress: ScanProgress;
  senders: SenderRecord[];
  monthly: MonthlyVolume[];
}

export type ActiveView = 'senders' | 'domains' | 'charts';

export type SenderSortField =
  | 'count'
  | 'email'
  | 'domain'
  | 'unreadCount'
  | 'firstSeenMs'
  | 'lastSeenMs';

export type DomainSortField =
  | 'totalCount'
  | 'uniqueAddresses'
  | 'domain'
  | 'lastSeenMs';

export type SortDirection = 'asc' | 'desc';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}
