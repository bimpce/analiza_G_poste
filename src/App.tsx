/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Play } from 'lucide-react';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
  type User,
} from './services/firebaseAuth';
import {
  createInitialProgress,
  describeGmailError,
  fetchGmailProfile,
  GmailAllMailScanner,
  GmailApiError,
} from './services/gmailScanner';
import type {
  ActiveView,
  DomainRecord,
  GmailProfile,
  MonthlyVolume,
  ScanConfig,
  ScanProgress,
  SenderRecord,
  SenderSortField,
  SortDirection,
  ToastMessage,
} from './types/gmail';
import { formatNumber } from './utils/emailParser';
import {
  copySendersTsv,
  exportDomainsCsv,
  exportReportJson,
  exportSendersCsv,
} from './utils/exportReport';
import { LandingView } from './components/LandingView';
import { Sidebar } from './components/Sidebar';
import { ScanProgressBar } from './components/ScanProgressBar';
import { KpiStrip } from './components/KpiStrip';
import { SendersTable } from './components/SendersTable';
import { DomainsTable } from './components/DomainsTable';
import { ChartsView } from './components/ChartsView';
import { SenderDetailDrawer } from './components/SenderDetailDrawer';
import { ExportMenu } from './components/ExportMenu';
import { PrintReport } from './components/PrintReport';

const DEFAULT_CONFIG: ScanConfig = {
  includeSent: false,
  includeSpamTrash: false,
  dateCutoff: 'all',
  customCutoffDate: '',
  maxMessages: null,
};

function configsEqual(a: ScanConfig, b: ScanConfig): boolean {
  return (
    a.includeSent === b.includeSent &&
    a.includeSpamTrash === b.includeSpamTrash &&
    a.dateCutoff === b.dateCutoff &&
    (a.dateCutoff !== 'custom' || a.customCutoffDate === b.customCutoffDate) &&
    a.maxMessages === b.maxMessages
  );
}

function getSignInErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Prijavno okno je bilo zaprto pred dokončanjem prijave. Poskusi znova.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Brskalnik je blokiral pojavno okno za prijavo. Dovoli pojavna okna za to stran in poskusi znova.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Ta domena trenutno ni dovoljena za Google prijavo.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Prijava z Google računom ni uspela. Poskusi znova.';
}

const VIEW_LABELS: Record<ActiveView, string> = {
  senders: 'Pošiljatelji',
  domains: 'Domene',
  charts: 'Grafi in pregled',
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isReauthing, setIsReauthing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<GmailProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('senders');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [config, setConfig] = useState<ScanConfig>(DEFAULT_CONFIG);
  const [lastRunConfig, setLastRunConfig] = useState<ScanConfig | null>(null);

  const [progress, setProgress] = useState<ScanProgress>(() =>
    createInitialProgress(0)
  );
  const [senders, setSenders] = useState<SenderRecord[]>([]);
  const [monthly, setMonthly] = useState<MonthlyVolume[]>([]);

  // Senders table filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [minCount, setMinCount] = useState(1);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [domainFilter, setDomainFilter] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SenderSortField>('count');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Detail drawer
  const [selectedSenderEmail, setSelectedSenderEmail] = useState<string | null>(
    null
  );

  // Toast feedback
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'neutral') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = Date.now();
      setToast({ id, text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 3200);
    },
    []
  );

  // Scanner lifecycle
  const scannerRef = useRef<GmailAllMailScanner | null>(null);
  useEffect(() => {
    const scanner = new GmailAllMailScanner((snapshot) => {
      setProgress(snapshot.progress);
      setSenders(snapshot.senders);
      setMonthly(snapshot.monthly);
    });
    scannerRef.current = scanner;
    return () => {
      scanner.destroy();
      scannerRef.current = null;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadProfile = useCallback(async (accessToken: string) => {
    setProfileError(null);
    try {
      const p = await fetchGmailProfile(accessToken);
      setProfile(p);
      setProgress((prev) =>
        prev.status === 'idle'
          ? { ...prev, estimatedTotal: p.messagesTotal }
          : prev
      );
      return p;
    } catch (err) {
      if (err instanceof GmailApiError && err.status === 401) {
        clearAccessToken();
        setNeedsAuth(true);
        setAuthError(
          'Seja je potekla. Ponovno se prijavi s svojim Google računom.'
        );
      } else {
        setProfileError(describeGmailError(err));
      }
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setNeedsAuth(false);
        setAuthReady(true);
        void loadProfile(token);
      },
      () => {
        setUser(null);
        setProfile(null);
        setNeedsAuth(true);
        setAuthReady(true);
      }
    );
    return () => unsubscribe();
  }, [loadProfile]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      await loadProfile(result.accessToken);
    } catch (err) {
      setAuthError(getSignInErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    scannerRef.current?.reset(0);
    setSenders([]);
    setMonthly([]);
    setLastRunConfig(null);
    setSelectedSenderEmail(null);
    setProfile(null);
    setProfileError(null);
    await logout();
    setNeedsAuth(true);
  };

  const handleStartScan = () => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setAuthError('Za začetek analize se ponovno prijavi z Google računom.');
      return;
    }
    setProfileError(null);
    setSelectedSenderEmail(null);
    setPage(1);
    setLastRunConfig({ ...config });
    const estimate =
      config.maxMessages !== null
        ? Math.min(config.maxMessages, profile?.messagesTotal || config.maxMessages)
        : profile?.messagesTotal || 0;
    scannerRef.current?.start(token, config, estimate);
  };

  const handlePauseScan = () => {
    scannerRef.current?.pause();
  };

  const handleResumeScan = () => {
    const token = getAccessToken();
    if (!token) {
      void handleReauthAndResume();
      return;
    }
    scannerRef.current?.resume(token);
  };

  const handleStopScan = () => {
    scannerRef.current?.stop();
  };

  const handleReauthAndResume = async () => {
    setIsReauthing(true);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      scannerRef.current?.resume(result.accessToken);
      showToast('Prijava obnovljena. Zajem se nadaljuje.', 'success');
    } catch (err) {
      showToast(getSignInErrorMessage(err), 'error');
    } finally {
      setIsReauthing(false);
    }
  };

  // Derived domain aggregation
  const domains = useMemo<DomainRecord[]>(() => {
    const map = new Map<string, DomainRecord>();
    for (const s of senders) {
      const existing = map.get(s.domain);
      if (!existing) {
        map.set(s.domain, {
          domain: s.domain,
          totalCount: s.count,
          unreadCount: s.unreadCount,
          uniqueAddresses: 1,
          topEmail: s.email,
          topEmailCount: s.count,
          firstSeenMs: s.firstSeenMs,
          lastSeenMs: s.lastSeenMs,
        });
      } else {
        existing.totalCount += s.count;
        existing.unreadCount += s.unreadCount;
        existing.uniqueAddresses += 1;
        if (s.count > existing.topEmailCount) {
          existing.topEmail = s.email;
          existing.topEmailCount = s.count;
        }
        if (
          s.firstSeenMs > 0 &&
          (existing.firstSeenMs === 0 || s.firstSeenMs < existing.firstSeenMs)
        ) {
          existing.firstSeenMs = s.firstSeenMs;
        }
        if (s.lastSeenMs > existing.lastSeenMs) {
          existing.lastSeenMs = s.lastSeenMs;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalCount - a.totalCount);
  }, [senders]);

  // Derived summary KPIs
  const summaryStats = useMemo(() => {
    const sortedCounts = senders.map((s) => s.count).sort((a, b) => b - a);
    const top10Count = sortedCounts
      .slice(0, 10)
      .reduce((sum, c) => sum + c, 0);
    const maxSenderCount = sortedCounts[0] ?? 0;
    let oneTimeSenders = 0;
    let totalUnread = 0;
    for (const s of senders) {
      if (s.count === 1) oneTimeSenders += 1;
      totalUnread += s.unreadCount;
    }
    return { top10Count, maxSenderCount, oneTimeSenders, totalUnread };
  }, [senders]);

  // Filtered & sorted senders
  const filteredSenders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = senders.filter((s) => {
      if (s.count < minCount) return false;
      if (onlyUnread && s.unreadCount === 0) return false;
      if (domainFilter && s.domain !== domainFilter) return false;
      if (q) {
        const hitEmail = s.email.includes(q);
        const hitDomain = s.domain.includes(q);
        const hitName =
          s.primaryName.toLowerCase().includes(q) ||
          s.displayNames.some((d) => d.name.toLowerCase().includes(q));
        if (!hitEmail && !hitDomain && !hitName) return false;
      }
      return true;
    });

    const mult = sortDir === 'desc' ? -1 : 1;
    list.sort((a, b) => {
      if (sortField === 'email') {
        return a.email.localeCompare(b.email, 'sl') * mult;
      }
      if (sortField === 'domain') {
        const cmp = a.domain.localeCompare(b.domain, 'sl');
        if (cmp !== 0) return cmp * mult;
        return b.count - a.count;
      }
      const diff = a[sortField] - b[sortField];
      if (diff !== 0) return diff * mult;
      return a.email.localeCompare(b.email, 'sl');
    });

    return list;
  }, [senders, searchQuery, minCount, onlyUnread, domainFilter, sortField, sortDir]);

  const allSendersByCount = useMemo(
    () => [...senders].sort((a, b) => b.count - a.count),
    [senders]
  );

  const selectedSender = useMemo(
    () =>
      selectedSenderEmail
        ? senders.find((s) => s.email === selectedSenderEmail) ?? null
        : null,
    [senders, selectedSenderEmail]
  );

  const isFiltered =
    searchQuery.trim() !== '' ||
    minCount > 1 ||
    onlyUnread ||
    domainFilter !== null;

  const configDirty =
    lastRunConfig !== null && !configsEqual(config, lastRunConfig);

  const handleToggleSort = (field: SenderSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir(field === 'email' || field === 'domain' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const handleClearAllFilters = () => {
    setSearchQuery('');
    setMinCount(1);
    setOnlyUnread(false);
    setDomainFilter(null);
    setPage(1);
  };

  const handleInspectDomain = (domain: string) => {
    setDomainFilter(domain);
    setActiveView('senders');
    setPage(1);
  };

  const accountEmail = profile?.emailAddress ?? user?.email ?? '';

  // Export handlers
  const handleExportAllCsv = () => {
    exportSendersCsv(allSendersByCount, progress.receivedCount);
    showToast(
      `CSV prenesen (${formatNumber(allSendersByCount.length)} pošiljateljev).`,
      'success'
    );
  };

  const handleExportFilteredCsv = () => {
    exportSendersCsv(filteredSenders, progress.receivedCount, 'filtrirano');
    showToast(
      `Filtriran CSV prenesen (${formatNumber(filteredSenders.length)} pošiljateljev).`,
      'success'
    );
  };

  const handleExportDomainsCsv = () => {
    exportDomainsCsv(domains, progress.receivedCount);
    showToast(
      `CSV domen prenesen (${formatNumber(domains.length)} domen).`,
      'success'
    );
  };

  const handleExportJson = () => {
    exportReportJson({
      accountEmail,
      config: lastRunConfig ?? config,
      progress,
      senders: allSendersByCount,
      domains,
    });
    showToast('JSON poročilo preneseno.', 'success');
  };

  const handleCopyTsv = async () => {
    const target = isFiltered ? filteredSenders : allSendersByCount;
    try {
      await copySendersTsv(target, progress.receivedCount);
      showToast(
        `Kopirano ${formatNumber(target.length)} vrstic v odložišče (TSV).`,
        'success'
      );
    } catch {
      showToast('Kopiranje v odložišče ni uspelo. Uporabi prenos CSV.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-500">Nalaganje …</p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <LandingView
        onSignIn={() => void handleLogin()}
        isLoggingIn={isLoggingIn}
        authError={authError}
      />
    );
  }

  const isIdle = progress.status === 'idle';
  const isInitialLoading = progress.status === 'scanning' && senders.length === 0;
  const hasResults = senders.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen no-print">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          uniqueSendersCount={senders.length}
          uniqueDomainsCount={domains.length}
          config={config}
          onChangeConfig={setConfig}
          configDirty={configDirty}
          onRestartWithConfig={handleStartScan}
          scanStatus={progress.status}
          userEmail={accountEmail}
          userName={user?.displayName ?? ''}
          userPhoto={user?.photoURL ?? null}
          profile={profile}
          onLogout={() => void handleLogout()}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top bar: breadcrumb on left, 1 primary action on right */}
          <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-6 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Odpri meni"
                className="lg:hidden p-1.5 -ml-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <Menu className="h-5 w-5" />
              </button>
              <nav aria-label="Pot" className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-500 whitespace-nowrap shrink-0">
                  Poročilo
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  /
                </span>
                <span className="font-display font-semibold text-slate-900 truncate">
                  {VIEW_LABELS[activeView]}
                </span>
              </nav>
            </div>

            <div className="shrink-0">
              {hasResults ? (
                <ExportMenu
                  totalSendersCount={senders.length}
                  filteredSendersCount={filteredSenders.length}
                  domainsCount={domains.length}
                  isFiltered={isFiltered}
                  onExportAllCsv={handleExportAllCsv}
                  onExportFilteredCsv={handleExportFilteredCsv}
                  onExportDomainsCsv={handleExportDomainsCsv}
                  onExportJson={handleExportJson}
                  onCopyTsv={() => void handleCopyTsv()}
                  onPrint={handlePrint}
                />
              ) : (
                <button
                  type="button"
                  onClick={handleStartScan}
                  disabled={progress.status === 'scanning'}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>
                    {progress.status === 'scanning'
                      ? 'Analiziranje …'
                      : 'Začni analizo'}
                  </span>
                </button>
              )}
            </div>
          </header>

          <main className="flex-1 px-4 sm:px-6 py-6 max-w-[1440px] w-full mx-auto space-y-5">
            {profileError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-center justify-between gap-4"
              >
                <span>{profileError}</span>
                <button
                  type="button"
                  onClick={() => {
                    const token = getAccessToken();
                    if (token) void loadProfile(token);
                  }}
                  className="font-medium underline hover:no-underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Poskusi znova
                </button>
              </div>
            )}

            {/* Idle / ready empty state */}
            {isIdle && (
              <section className="bg-white border border-slate-200 rounded-lg px-6 sm:px-10 py-14">
                <div className="max-w-2xl">
                  <p className="text-xs font-medium text-blue-700">
                    Račun povezan · {accountEmail}
                  </p>
                  <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                    Pripravljen na pregled vse pošte (All Mail)
                  </h1>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                    {profile ? (
                      <>
                        V Gmail računu je ocenjeno približno{' '}
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatNumber(profile.messagesTotal)}
                        </span>{' '}
                        sporočil.{' '}
                      </>
                    ) : null}
                    Aplikacija bo prebrala samo glave (
                    <span className="font-mono text-xs text-slate-800">
                      From, Date, Subject
                    </span>
                    ) in oznake, izločila{' '}
                    {config.includeSent
                      ? 'osnutke'
                      : 'poslana sporočila in osnutke'}{' '}
                    ter za vsak različen e-poštni naslov izračunala natančno število
                    prejetih sporočil.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleStartScan}
                      className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                    >
                      <Play className="h-4 w-4" />
                      <span>Začni analizo All Mail</span>
                    </button>
                    <span className="text-xs text-slate-500">
                      Zajem lahko kadarkoli začasno ustaviš ali zaključiš.
                    </span>
                  </div>

                  <dl className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
                    <div>
                      <dt className="text-slate-500">Obseg sporočil</dt>
                      <dd className="mt-1 font-medium text-slate-900">
                        {config.maxMessages === null
                          ? 'Celoten All Mail'
                          : `Največ ${formatNumber(config.maxMessages)}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Poslana in smeti</dt>
                      <dd className="mt-1 font-medium text-slate-900">
                        {config.includeSent ? 'S poslanimi' : 'Samo prispela'} ·{' '}
                        {config.includeSpamTrash
                          ? 'vklj. spam/smeti'
                          : 'brez spama/smeti'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Časovno obdobje</dt>
                      <dd className="mt-1 font-medium text-slate-900">
                        {config.dateCutoff === 'all'
                          ? 'Vsa zgodovina'
                          : config.dateCutoff === '30d'
                            ? 'Zadnjih 30 dni'
                            : config.dateCutoff === '90d'
                              ? 'Zadnjih 90 dni'
                              : config.dateCutoff === '1y'
                                ? 'Zadnjih 12 mesecev'
                                : config.dateCutoff === '2y'
                                  ? 'Zadnji 2 leti'
                                  : `Od ${config.customCutoffDate || '—'}`}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>
            )}

            {/* Active / Completed / Paused workspace */}
            {!isIdle && (
              <>
                <ScanProgressBar
                  progress={progress}
                  onStart={handleStartScan}
                  onPause={handlePauseScan}
                  onResume={handleResumeScan}
                  onStop={handleStopScan}
                  onReauthAndResume={() => void handleReauthAndResume()}
                  isReauthing={isReauthing}
                />

                <KpiStrip
                  totalReceived={progress.receivedCount}
                  uniqueSenders={senders.length}
                  uniqueDomains={domains.length}
                  top10Count={summaryStats.top10Count}
                  oneTimeSenders={summaryStats.oneTimeSenders}
                  totalUnread={summaryStats.totalUnread}
                />

                {activeView === 'senders' && (
                  <SendersTable
                    rows={filteredSenders}
                    totalUnfilteredCount={senders.length}
                    totalReceived={progress.receivedCount}
                    maxSenderCount={summaryStats.maxSenderCount}
                    isInitialLoading={isInitialLoading}
                    searchQuery={searchQuery}
                    onSearchChange={(val) => {
                      setSearchQuery(val);
                      setPage(1);
                    }}
                    minCount={minCount}
                    onMinCountChange={(val) => {
                      setMinCount(val);
                      setPage(1);
                    }}
                    onlyUnread={onlyUnread}
                    onOnlyUnreadChange={(val) => {
                      setOnlyUnread(val);
                      setPage(1);
                    }}
                    domainFilter={domainFilter}
                    onClearDomainFilter={() => {
                      setDomainFilter(null);
                      setPage(1);
                    }}
                    sortField={sortField}
                    sortDir={sortDir}
                    onToggleSort={handleToggleSort}
                    page={page}
                    pageSize={pageSize}
                    onPageChange={setPage}
                    onPageSizeChange={(size) => {
                      setPageSize(size);
                      setPage(1);
                    }}
                    onClearAllFilters={handleClearAllFilters}
                    onSelectSender={(sender) =>
                      setSelectedSenderEmail(sender.email)
                    }
                    selectedEmail={selectedSenderEmail}
                  />
                )}

                {activeView === 'domains' && (
                  <DomainsTable
                    domains={domains}
                    totalReceived={progress.receivedCount}
                    isInitialLoading={isInitialLoading}
                    onInspectDomain={handleInspectDomain}
                  />
                )}

                {activeView === 'charts' && (
                  <ChartsView
                    senders={senders}
                    monthly={monthly}
                    totalReceived={progress.receivedCount}
                    onSelectSender={(sender) =>
                      setSelectedSenderEmail(sender.email)
                    }
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Sender detail drawer */}
      <SenderDetailDrawer
        sender={selectedSender}
        totalReceived={progress.receivedCount}
        onClose={() => setSelectedSenderEmail(null)}
        onFilterByDomain={handleInspectDomain}
      />

      {/* Printable report (shown only on window.print()) */}
      {hasResults && (
        <PrintReport
          accountEmail={accountEmail}
          senders={isFiltered ? filteredSenders : allSendersByCount}
          totalReceived={progress.receivedCount}
          uniqueDomains={domains.length}
          isPartial={progress.status !== 'completed'}
        />
      )}

      {/* Subtle toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 rounded-md border px-4 py-2.5 text-xs font-medium shadow-md ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : toast.tone === 'success'
                ? 'border-slate-800 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
