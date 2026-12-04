import { formatNumber, formatPercent } from '../utils/emailParser';

interface KpiStripProps {
  totalReceived: number;
  uniqueSenders: number;
  uniqueDomains: number;
  top10Count: number;
  oneTimeSenders: number;
  totalUnread: number;
}

export function KpiStrip({
  totalReceived,
  uniqueSenders,
  uniqueDomains,
  top10Count,
  oneTimeSenders,
  totalUnread,
}: KpiStripProps) {
  const avgPerSender =
    uniqueSenders > 0
      ? (totalReceived / uniqueSenders).toFixed(1).replace('.', ',')
      : '0,0';

  const metrics = [
    {
      label: 'Prejeta sporočila',
      value: formatNumber(totalReceived),
      subtext:
        totalUnread > 0
          ? `${formatNumber(totalUnread)} neprebranih`
          : 'Vsa prebrana v naboru',
    },
    {
      label: 'Edinstveni naslovi',
      value: formatNumber(uniqueSenders),
      subtext:
        uniqueSenders > 0
          ? `Povprečno ${avgPerSender} na naslov`
          : 'Različni e-poštni naslovi',
    },
    {
      label: 'Edinstvene domene',
      value: formatNumber(uniqueDomains),
      subtext:
        uniqueSenders > 0
          ? `${formatNumber(oneTimeSenders)} enkratnih pošiljateljev`
          : 'Združeno po domeni',
    },
    {
      label: 'Delež prvih 10',
      value: formatPercent(top10Count, totalReceived),
      subtext:
        totalReceived > 0
          ? `${formatNumber(top10Count)} sporočil iz top 10`
          : 'Koncentracija prometa',
    },
  ];

  return (
    <section
      aria-label="Ključni povzetek"
      className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200 overflow-hidden"
    >
      {metrics.map((m) => (
        <div key={m.label} className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">{m.label}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {m.value}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums truncate">
            {m.subtext}
          </p>
        </div>
      ))}
    </section>
  );
}
