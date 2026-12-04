import { BarChart3, Globe, LogOut, Mail, RefreshCw, X } from 'lucide-react';
import type {
  ActiveView,
  DateCutoffPreset,
  GmailProfile,
  ScanConfig,
  ScanStatus,
} from '../types/gmail';
import { formatNumber } from '../utils/emailParser';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  uniqueSendersCount: number;
  uniqueDomainsCount: number;
  config: ScanConfig;
  onChangeConfig: (next: ScanConfig) => void;
  configDirty: boolean;
  onRestartWithConfig: () => void;
  scanStatus: ScanStatus;
  userEmail: string;
  userName: string;
  userPhoto: string | null;
  profile: GmailProfile | null;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const DATE_PRESETS: Array<{ value: DateCutoffPreset; label: string }> = [
  { value: 'all', label: 'Vsa zgodovina (brez omejitve)' },
  { value: '30d', label: 'Zadnjih 30 dni' },
  { value: '90d', label: 'Zadnjih 90 dni' },
  { value: '1y', label: 'Zadnjih 12 mesecev' },
  { value: '2y', label: 'Zadnji 2 leti' },
  { value: 'custom', label: 'Od izbranega datuma …' },
];

const LIMIT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Vsa sporočila (All Mail)' },
  { value: '1000', label: 'Največ 1.000 sporočil' },
  { value: '5000', label: 'Največ 5.000 sporočil' },
  { value: '10000', label: 'Največ 10.000 sporočil' },
  { value: '25000', label: 'Največ 25.000 sporočil' },
];

export function Sidebar({
  activeView,
  onSelectView,
  uniqueSendersCount,
  uniqueDomainsCount,
  config,
  onChangeConfig,
  configDirty,
  onRestartWithConfig,
  scanStatus,
  userEmail,
  userName,
  userPhoto,
  profile,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const isScanning = scanStatus === 'scanning';

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: typeof Mail;
    count?: number;
  }> = [
    {
      id: 'senders',
      label: 'Pošiljatelji',
      icon: Mail,
      count: uniqueSendersCount > 0 ? uniqueSendersCount : undefined,
    },
    {
      id: 'domains',
      label: 'Domene',
      icon: Globe,
      count: uniqueDomainsCount > 0 ? uniqueDomainsCount : undefined,
    },
    {
      id: 'charts',
      label: 'Grafi in pregled',
      icon: BarChart3,
    },
  ];

  const initials = (userName || userEmail || 'U')
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200 w-64 shrink-0">
      {/* Brand header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Poštni Pregled
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Zapri meni"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation + scan settings */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <nav aria-label="Pogledi poročila" className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700 ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`font-mono text-xs tabular-nums ml-2 shrink-0 ${
                      active ? 'text-blue-700' : 'text-slate-500'
                    }`}
                  >
                    {formatNumber(item.count)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 pt-5 px-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900">
              Nastavitve zajema
            </h2>
            {isScanning && (
              <span className="text-xs text-slate-400">Zaklenjeno</span>
            )}
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={config.includeSent}
                disabled={isScanning}
                onChange={(e) =>
                  onChangeConfig({ ...config, includeSent: e.target.checked })
                }
                className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700 disabled:opacity-50"
              />
              <span>Vključi tudi poslana sporočila (Sent)</span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={config.includeSpamTrash}
                disabled={isScanning}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    includeSpamTrash: e.target.checked,
                  })
                }
                className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700 disabled:opacity-50"
              />
              <span>Vključi vsiljeno pošto in smeti</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="scan-date-cutoff"
              className="block text-xs font-medium text-slate-600"
            >
              Časovno obdobje
            </label>
            <select
              id="scan-date-cutoff"
              value={config.dateCutoff}
              disabled={isScanning}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  dateCutoff: e.target.value as DateCutoffPreset,
                  customCutoffDate:
                    e.target.value === 'custom' && !config.customCutoffDate
                      ? new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)
                          .toISOString()
                          .slice(0, 10)
                      : config.customCutoffDate,
                })
              }
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            >
              {DATE_PRESETS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {config.dateCutoff === 'custom' && (
              <input
                type="date"
                aria-label="Začetni datum"
                value={config.customCutoffDate}
                disabled={isScanning}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    customCutoffDate: e.target.value,
                  })
                }
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-blue-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="scan-max-limit"
              className="block text-xs font-medium text-slate-600"
            >
              Obseg zajema
            </label>
            <select
              id="scan-max-limit"
              value={config.maxMessages === null ? '' : String(config.maxMessages)}
              disabled={isScanning}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  maxMessages: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            >
              {LIMIT_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {configDirty && !isScanning && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  onRestartWithConfig();
                  onCloseMobile();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>Ponovno analiziraj</span>
              </button>
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-slate-500 pt-1">
            Dovoljenje bere samo glave in oznake sporočil. Vsebina e-pošte se nikoli ne prenese.
          </p>
        </div>
      </div>

      {/* Account footer */}
      <div className="border-t border-slate-200 p-4 shrink-0 space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {userPhoto ? (
            <img
              src={userPhoto}
              alt={userName || userEmail}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full border border-slate-200 object-cover shrink-0"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-semibold text-slate-700 shrink-0">
              {initials || 'U'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-900 truncate" title={userEmail}>
              {userEmail}
            </p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {profile
                ? `~${formatNumber(profile.messagesTotal)} sporočil`
                : 'Povezan račun'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <LogOut className="h-3.5 w-3.5 text-slate-400" />
          <span>Odjava</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block no-print h-screen sticky top-0 shrink-0">
        {content}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Navigacija"
        >
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
