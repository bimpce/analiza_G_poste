import { useEffect, useState } from 'react';
import { Check, Copy, Filter, X } from 'lucide-react';
import type { SenderRecord } from '../types/gmail';
import {
  formatDate,
  formatGmailLabel,
  formatNumber,
  formatPercent,
} from '../utils/emailParser';

interface SenderDetailDrawerProps {
  sender: SenderRecord | null;
  totalReceived: number;
  onClose: () => void;
  onFilterByDomain: (domain: string) => void;
}

export function SenderDetailDrawer({
  sender,
  totalReceived,
  onClose,
  onFilterByDomain,
}: SenderDetailDrawerProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [sender?.email]);

  useEffect(() => {
    if (!sender) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [sender, onClose]);

  if (!sender) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(sender.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const formattedLabels = sender.labels
    .map(formatGmailLabel)
    .filter((v, i, arr) => arr.indexOf(v) === i);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Podrobnosti za ${sender.email}`}
    >
      <div
        className="fixed inset-0 bg-slate-900/25 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md bg-white border-l border-slate-200 h-full flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Podrobnosti pošiljatelja
            </p>
            <h2 className="mt-1 font-mono text-sm font-semibold text-slate-900 break-all">
              {sender.email}
            </h2>
            {sender.primaryName && (
              <p className="mt-0.5 text-xs text-slate-600 truncate">
                {sender.primaryName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zapri podrobnosti"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/60 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyEmail()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-green-700" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>{copied ? 'Kopirano' : 'Kopiraj naslov'}</span>
          </button>

          {!sender.domain.startsWith('(') && (
            <button
              type="button"
              onClick={() => {
                onFilterByDomain(sender.domain);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap truncate"
            >
              <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">Vsi z {sender.domain}</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Metrics */}
          <div className="grid grid-cols-3 border border-slate-200 rounded-md divide-x divide-slate-200">
            <div className="px-3.5 py-3">
              <p className="text-[11px] text-slate-500">Sporočila</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatNumber(sender.count)}
              </p>
            </div>
            <div className="px-3.5 py-3">
              <p className="text-[11px] text-slate-500">Delež</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatPercent(sender.count, totalReceived)}
              </p>
            </div>
            <div className="px-3.5 py-3">
              <p className="text-[11px] text-slate-500">Neprebrano</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatNumber(sender.unreadCount)}
              </p>
            </div>
          </div>

          {/* Dates & Domain */}
          <dl className="divide-y divide-slate-100 text-xs border-t border-b border-slate-200">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Domena</dt>
              <dd className="font-mono text-slate-900">{sender.domain}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Prvo prejeto</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {formatDate(sender.firstSeenMs)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Zadnje prejeto</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {formatDate(sender.lastSeenMs)}
              </dd>
            </div>
            {formattedLabels.length > 0 && (
              <div className="py-2.5 flex items-start justify-between gap-4">
                <dt className="text-slate-500 shrink-0">Oznake</dt>
                <dd className="text-slate-700 text-right leading-relaxed">
                  {formattedLabels.join(' · ')}
                </dd>
              </div>
            )}
          </dl>

          {/* Display name variants */}
          {sender.displayNames.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Zaznana prikazna imena ({sender.displayNames.length})
              </h3>
              <ul className="divide-y divide-slate-100 border-t border-slate-200 text-xs">
                {sender.displayNames.slice(0, 10).map((entry) => (
                  <li
                    key={entry.name}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <span className="text-slate-700 truncate" title={entry.name}>
                      {entry.name}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums shrink-0">
                      {formatNumber(entry.count)}×
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recent subjects */}
          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-2">
              Zadnje zadeve (do 5)
            </h3>
            {sender.recentSubjects.length === 0 ? (
              <p className="text-xs text-slate-500">Ni zabeleženih zadev.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border-t border-slate-200">
                {sender.recentSubjects.map((item, idx) => (
                  <li key={`${item.dateMs}-${idx}`} className="py-2.5 space-y-0.5">
                    <p
                      className={`text-xs leading-snug break-words ${
                        item.unread
                          ? 'font-semibold text-slate-900'
                          : 'text-slate-800'
                      }`}
                    >
                      {item.subject}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatDate(item.dateMs)}
                      {item.unread ? ' · Neprebrano' : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-slate-400">
              Prikazane so le glave zadev. Vsebina sporočil ni prebrana.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
