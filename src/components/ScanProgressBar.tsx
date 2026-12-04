import {
  AlertCircle,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
} from 'lucide-react';
import type { ScanProgress } from '../types/gmail';
import { formatDateTime, formatDuration, formatNumber } from '../utils/emailParser';

interface ScanProgressBarProps {
  progress: ScanProgress;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReauthAndResume: () => void;
  isReauthing: boolean;
}

export function ScanProgressBar({
  progress,
  onStart,
  onPause,
  onResume,
  onStop,
  onReauthAndResume,
  isReauthing,
}: ScanProgressBarProps) {
  if (progress.status === 'idle') {
    return null;
  }

  const totalBase = Math.max(
    progress.estimatedTotal,
    progress.listedCount,
    progress.processedCount,
    1
  );
  const rawPct =
    progress.status === 'completed'
      ? 100
      : Math.min(99.5, (progress.processedCount / totalBase) * 100);
  const displayPct =
    progress.status === 'completed'
      ? '100 %'
      : `${rawPct.toFixed(1).replace('.', ',')} %`;

  const remaining = Math.max(0, totalBase - progress.processedCount);
  const etaSec =
    progress.status === 'scanning' && progress.messagesPerSecond > 0 && remaining > 0
      ? remaining / progress.messagesPerSecond
      : null;

  const isScanning = progress.status === 'scanning';
  const isPaused = progress.status === 'paused';
  const isCompleted = progress.status === 'completed';
  const isStopped = progress.status === 'stopped';
  const isError = progress.status === 'error';
  const isAuthExpired = progress.status === 'auth_expired';

  const statusLabel = (() => {
    if (isScanning && progress.rateLimitBackoffMs > 0) {
      return `Začasna upočasnitev zaradi omejitve Gmaila (${Math.ceil(
        progress.rateLimitBackoffMs / 1000
      )} s)`;
    }
    if (isScanning) return 'Zajem sporočil iz All Mail v teku …';
    if (isPaused) return 'Zajem je začasno ustavljen';
    if (isCompleted) {
      if (progress.stoppedByCutoff) {
        return 'Zajem zaključen (dosežena izbrana časovna meja)';
      }
      if (progress.stoppedByLimit) {
        return 'Zajem zaključen (dosežena izbrana omejitev sporočil)';
      }
      return 'Zajem celotne pošte je zaključen';
    }
    if (isStopped) return 'Zajem ustavljen — prikazani so delni rezultati';
    if (isAuthExpired) return 'Prijavna seja je potekla';
    if (isError) return 'Napaka med zajemom';
    return '';
  })();

  const statusToneClass = isCompleted
    ? 'text-green-700'
    : isPaused || isStopped || (isScanning && progress.rateLimitBackoffMs > 0)
      ? 'text-amber-700'
      : isError || isAuthExpired
        ? 'text-red-700'
        : 'text-slate-900';

  const barToneClass = isCompleted
    ? 'bg-green-600'
    : isPaused || isStopped || (isScanning && progress.rateLimitBackoffMs > 0)
      ? 'bg-amber-500'
      : isError || isAuthExpired
        ? 'bg-red-600'
        : 'bg-blue-700';

  return (
    <section
      aria-label="Stanje zajema"
      className="no-print bg-white border border-slate-200 rounded-lg p-4 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className={`flex items-center gap-2 text-sm font-semibold ${statusToneClass}`}>
            {isCompleted && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {(isError || isAuthExpired) && <AlertCircle className="h-4 w-4 shrink-0" />}
            <span className="truncate">{statusLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
            <span>
              Obdelano {formatNumber(progress.processedCount)}
              {progress.estimatedTotal > 0 && !isCompleted
                ? ` / ~${formatNumber(totalBase)}`
                : ''}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>Prejeto {formatNumber(progress.receivedCount)}</span>
            {progress.skippedSentOrDraft > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  Izločeno (poslano/osnutki) {formatNumber(progress.skippedSentOrDraft)}
                </span>
              </>
            )}
            {progress.skippedOlder > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>Starejše od meje {formatNumber(progress.skippedOlder)}</span>
              </>
            )}
            {progress.failedCount > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-amber-700">
                  Neuspešno {formatNumber(progress.failedCount)}
                </span>
              </>
            )}
            {isScanning && progress.messagesPerSecond > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>{formatNumber(progress.messagesPerSecond)} spor./s</span>
              </>
            )}
            {etaSec !== null && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>Preostalo ~{formatDuration(etaSec)}</span>
              </>
            )}
            {(isCompleted || isStopped) && progress.completedAtMs && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>Zaključeno {formatDateTime(progress.completedAtMs)}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isScanning && (
            <>
              <button
                type="button"
                onClick={onPause}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pavza</span>
              </button>
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Ustavi</span>
              </button>
            </>
          )}

          {isPaused && (
            <>
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Nadaljuj</span>
              </button>
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Zaključi tukaj</span>
              </button>
            </>
          )}

          {isAuthExpired && (
            <>
              <button
                type="button"
                onClick={onReauthAndResume}
                disabled={isReauthing}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {isReauthing ? 'Obnavljanje …' : 'Obnovi prijavo in nadaljuj'}
                </span>
              </button>
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Obdrži delno</span>
              </button>
            </>
          )}

          {isError && (
            <>
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Poskusi nadaljevati</span>
              </button>
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Začni znova</span>
              </button>
            </>
          )}

          {(isCompleted || isStopped) && (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Ponovno preberi</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress track (shown during active/paused/error or completed as crisp thin bar) */}
      <div className="flex items-center gap-3">
        <div
          className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(rawPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Napredek zajema sporočil"
        >
          <div
            className={`h-full ${barToneClass} transition-transform duration-200 origin-left`}
            style={{ transform: `scaleX(${Math.max(0.005, rawPct / 100)})` }}
          />
        </div>
        <span className="font-mono text-xs font-medium text-slate-600 tabular-nums w-14 text-right shrink-0">
          {displayPct}
        </span>
      </div>

      {progress.errorMessage && (isError || isAuthExpired) && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {progress.errorMessage}
        </p>
      )}
    </section>
  );
}
