import { useMemo, useState } from 'react';
import type { MonthlyVolume, SenderRecord } from '../types/gmail';
import {
  formatMonthKey,
  formatNumber,
  formatPercent,
} from '../utils/emailParser';

interface ChartsViewProps {
  senders: SenderRecord[];
  monthly: MonthlyVolume[];
  totalReceived: number;
  onSelectSender: (sender: SenderRecord) => void;
}

interface FrequencyBucket {
  label: string;
  senderCount: number;
  messageCount: number;
}

export function ChartsView({
  senders,
  monthly,
  totalReceived,
  onSelectSender,
}: ChartsViewProps) {
  const [hoveredMonth, setHoveredMonth] = useState<MonthlyVolume | null>(null);

  const top15 = useMemo(() => {
    return [...senders].sort((a, b) => b.count - a.count).slice(0, 15);
  }, [senders]);

  const maxTopCount = top15[0]?.count ?? 1;

  const buckets = useMemo<FrequencyBucket[]>(() => {
    const defs = [
      { label: '1 sporočilo', min: 1, max: 1 },
      { label: '2–4 sporočila', min: 2, max: 4 },
      { label: '5–9 sporočil', min: 5, max: 9 },
      { label: '10–24 sporočil', min: 10, max: 24 },
      { label: '25–99 sporočil', min: 25, max: 99 },
      { label: '100+ sporočil', min: 100, max: Infinity },
    ];
    const result = defs.map((d) => ({
      label: d.label,
      senderCount: 0,
      messageCount: 0,
    }));

    for (const s of senders) {
      for (let i = 0; i < defs.length; i++) {
        if (s.count >= defs[i].min && s.count <= defs[i].max) {
          result[i].senderCount += 1;
          result[i].messageCount += s.count;
          break;
        }
      }
    }
    return result;
  }, [senders]);

  const maxBucketMessages = useMemo(
    () => Math.max(1, ...buckets.map((b) => b.messageCount)),
    [buckets]
  );

  const maxMonthlyCount = useMemo(
    () => Math.max(1, ...monthly.map((m) => m.count)),
    [monthly]
  );

  // Fill gaps if <= 60 months so the timeline shows empty months honestly
  const timeline = useMemo(() => {
    if (monthly.length <= 1) return monthly;
    const first = monthly[0].month;
    const last = monthly[monthly.length - 1].month;
    const [fy, fm] = first.split('-').map(Number);
    const [ly, lm] = last.split('-').map(Number);
    const span = (ly - fy) * 12 + (lm - fm) + 1;
    if (span <= 1 || span > 120) return monthly;

    const map = new Map(monthly.map((m) => [m.month, m.count]));
    const filled: MonthlyVolume[] = [];
    for (let i = 0; i < span; i++) {
      const totalM = fy * 12 + (fm - 1) + i;
      const y = Math.floor(totalM / 12);
      const m = (totalM % 12) + 1;
      const key = `${y}-${String(m).padStart(2, '0')}`;
      filled.push({ month: key, count: map.get(key) ?? 0 });
    }
    return filled;
  }, [monthly]);

  const activeMonth = hoveredMonth ?? timeline[timeline.length - 1] ?? null;

  if (senders.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-600">
        Grafi se prikažejo takoj, ko so na voljo prvi zajeti podatki o pošiljateljih.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top 15 Senders + Frequency distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                15 najpogostejših pošiljateljev
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik na vrstico odpre podrobnosti pošiljatelja.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
              {formatPercent(
                top15.reduce((s, r) => s + r.count, 0),
                totalReceived
              )}{' '}
              vseh
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {top15.map((sender, idx) => {
              const pctWidth = Math.max(
                1.5,
                (sender.count / maxTopCount) * 100
              );
              return (
                <button
                  key={sender.email}
                  type="button"
                  onClick={() => onSelectSender(sender)}
                  className="w-full text-left group cursor-pointer rounded px-1.5 py-1 -mx-1.5 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums w-5 text-right shrink-0">
                        {idx + 1}.
                      </span>
                      <span
                        className="font-mono font-medium text-slate-900 truncate group-hover:text-blue-700 transition-colors"
                        title={sender.email}
                      >
                        {sender.email}
                      </span>
                      {sender.primaryName && (
                        <span className="hidden sm:inline text-[11px] text-slate-400 truncate">
                          · {sender.primaryName}
                        </span>
                      )}
                    </div>
                    <div className="font-mono tabular-nums shrink-0 flex items-baseline gap-2">
                      <span className="font-semibold text-slate-900">
                        {formatNumber(sender.count)}
                      </span>
                      <span className="text-[11px] text-slate-500 w-12 text-right">
                        {formatPercent(sender.count, totalReceived)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 pl-7">
                    <div className="h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
                      <svg
                        viewBox="0 0 100 8"
                        preserveAspectRatio="none"
                        className="h-full w-full block"
                      >
                        <rect
                          x="0"
                          y="0"
                          width={pctWidth}
                          height="8"
                          fill="#1d4ed8"
                        />
                      </svg>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Frequency distribution */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="pb-4 border-b border-slate-200">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Porazdelitev po pogostosti
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Primerjava števila naslovov in deleža prejetih sporočil.
            </p>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {buckets.map((bucket) => {
              const barPct =
                bucket.messageCount > 0
                  ? Math.max(1.5, (bucket.messageCount / maxBucketMessages) * 100)
                  : 0;
              return (
                <div key={bucket.label} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800">
                      {bucket.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      <strong className="text-slate-900 font-semibold">
                        {formatNumber(bucket.senderCount)}
                      </strong>{' '}
                      naslovov · {formatNumber(bucket.messageCount)} spor. (
                      {formatPercent(bucket.messageCount, totalReceived)})
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
                    {barPct > 0 && (
                      <svg
                        viewBox="0 0 100 8"
                        preserveAspectRatio="none"
                        className="h-full w-full block"
                      >
                        <rect
                          x="0"
                          y="0"
                          width={barPct}
                          height="8"
                          fill="#334155"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Monthly received timeline */}
      {timeline.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Prejeta sporočila po mesecih
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Obdobje {formatMonthKey(timeline[0].month)} –{' '}
                {formatMonthKey(timeline[timeline.length - 1].month)} (
                {formatNumber(timeline.length)} mesecev)
              </p>
            </div>
            {activeMonth && (
              <div className="font-mono text-xs tabular-nums text-slate-700">
                <span>{formatMonthKey(activeMonth.month)}:</span>{' '}
                <strong className="text-slate-900 font-semibold">
                  {formatNumber(activeMonth.count)} sporočil
                </strong>
              </div>
            )}
          </div>

          <div className="mt-4">
            <svg
              viewBox={`0 0 ${Math.max(timeline.length * 14, 140)} 180`}
              className="w-full h-44 block overflow-visible"
              role="img"
              aria-label="Stolpčni graf prejetih sporočil po mesecih"
              onMouseLeave={() => setHoveredMonth(null)}
            >
              {/* Subtle horizontal reference lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 160 - t * 144;
                return (
                  <line
                    key={t}
                    x1="0"
                    x2={Math.max(timeline.length * 14, 140)}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeWidth="0.75"
                  />
                );
              })}

              {timeline.map((item, i) => {
                const slotW =
                  Math.max(timeline.length * 14, 140) / timeline.length;
                const barW = Math.max(2, slotW * 0.72);
                const x = i * slotW + (slotW - barW) / 2;
                const h =
                  item.count > 0
                    ? Math.max(2, (item.count / maxMonthlyCount) * 144)
                    : 0;
                const y = 160 - h;
                const isActive = activeMonth?.month === item.month;

                return (
                  <g
                    key={item.month}
                    onMouseEnter={() => setHoveredMonth(item)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={i * slotW}
                      y={16}
                      width={slotW}
                      height={144}
                      fill="transparent"
                    />
                    {h > 0 && (
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        fill={isActive ? '#1d4ed8' : '#64748b'}
                        rx={1}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
              <span>{formatMonthKey(timeline[0].month)}</span>
              {timeline.length > 2 && (
                <span>
                  {formatMonthKey(
                    timeline[Math.floor(timeline.length / 2)].month
                  )}
                </span>
              )}
              <span>{formatMonthKey(timeline[timeline.length - 1].month)}</span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
