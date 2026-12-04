import type { SenderRecord } from '../types/gmail';
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatPercent,
} from '../utils/emailParser';

interface PrintReportProps {
  accountEmail: string;
  senders: SenderRecord[];
  totalReceived: number;
  uniqueDomains: number;
  isPartial: boolean;
}

export function PrintReport({
  accountEmail,
  senders,
  totalReceived,
  uniqueDomains,
  isPartial,
}: PrintReportProps) {
  const sorted = [...senders].sort((a, b) => b.count - a.count);

  return (
    <div className="hidden print-only bg-white text-slate-900">
      <div className="border-b border-slate-300 pb-3 mb-4 flex items-end justify-between">
        <div>
          <h1 className="font-display text-lg font-bold">
            Poštni Pregled — Poročilo pošiljateljev (All Mail)
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Račun: {accountEmail} · Izdelano: {formatDateTime(Date.now())}
            {isPartial ? ' · Delni zajem' : ''}
          </p>
        </div>
        <div className="text-right font-mono text-xs tabular-nums text-slate-700">
          Prejeta sporočila: {formatNumber(totalReceived)} · Edinstveni naslovi:{' '}
          {formatNumber(senders.length)} · Domene: {formatNumber(uniqueDomains)}
        </div>
      </div>

      <table className="w-full text-left border-collapse text-[10px]">
        <thead>
          <tr className="border-b border-slate-400 text-slate-700">
            <th className="py-1.5 pr-2 text-right font-mono w-10">#</th>
            <th className="py-1.5 px-2">E-poštni naslov</th>
            <th className="py-1.5 px-2">Prikazno ime</th>
            <th className="py-1.5 px-2">Domena</th>
            <th className="py-1.5 px-2 text-right">Sporočila</th>
            <th className="py-1.5 px-2 text-right">Delež</th>
            <th className="py-1.5 px-2 text-right">Prvo</th>
            <th className="py-1.5 pl-2 text-right">Zadnje</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {sorted.map((s, idx) => (
            <tr key={s.email}>
              <td className="py-1 pr-2 text-right font-mono tabular-nums text-slate-500">
                {idx + 1}
              </td>
              <td className="py-1 px-2 font-mono font-medium">{s.email}</td>
              <td className="py-1 px-2 text-slate-700">{s.primaryName || '—'}</td>
              <td className="py-1 px-2 font-mono text-slate-600">{s.domain}</td>
              <td className="py-1 px-2 text-right font-mono font-semibold tabular-nums">
                {formatNumber(s.count)}
              </td>
              <td className="py-1 px-2 text-right font-mono tabular-nums text-slate-600">
                {formatPercent(s.count, totalReceived)}
              </td>
              <td className="py-1 px-2 text-right font-mono tabular-nums text-slate-600">
                {formatDate(s.firstSeenMs)}
              </td>
              <td className="py-1 pl-2 text-right font-mono tabular-nums text-slate-600">
                {formatDate(s.lastSeenMs)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
