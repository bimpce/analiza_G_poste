import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import type {
  DomainRecord,
  DomainSortField,
  SortDirection,
} from '../types/gmail';
import { formatDate, formatNumber, formatPercent } from '../utils/emailParser';

interface DomainsTableProps {
  domains: DomainRecord[];
  totalReceived: number;
  isInitialLoading: boolean;
  onInspectDomain: (domain: string) => void;
}

const PAGE_SIZE = 50;

export function DomainsTable({
  domains,
  totalReceived,
  isInitialLoading,
  onInspectDomain,
}: DomainsTableProps) {
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<DomainSortField>('totalCount');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  const toggleSort = (field: DomainSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir(field === 'domain' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? domains.filter(
          (d) =>
            d.domain.includes(q) || d.topEmail.toLowerCase().includes(q)
        )
      : [...domains];

    const mult = sortDir === 'desc' ? -1 : 1;
    list.sort((a, b) => {
      if (sortField === 'domain') {
        return a.domain.localeCompare(b.domain, 'sl') * mult;
      }
      const diff = a[sortField] - b[sortField];
      if (diff !== 0) return diff * mult;
      return b.totalCount - a.totalCount;
    });

    return list;
  }, [domains, search, sortField, sortDir]);

  const maxDomainCount = useMemo(
    () => domains.reduce((m, d) => Math.max(m, d.totalCount), 0),
    [domains]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const renderSortIcon = (field: DomainSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-300 shrink-0" />;
    }
    return sortDir === 'desc' ? (
      <ArrowDown className="h-3.5 w-3.5 text-blue-700 shrink-0" />
    ) : (
      <ArrowUp className="h-3.5 w-3.5 text-blue-700 shrink-0" />
    );
  };

  return (
    <section
      aria-label="Tabela domen"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Išči domeno ali glavni naslov …"
            aria-label="Išči domene"
            className="w-full rounded-md border border-slate-200 bg-white pl-8 pr-8 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              aria-label="Počisti iskanje"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500 font-mono tabular-nums">
          {search.trim()
            ? `Prikazano ${formatNumber(filtered.length)} od ${formatNumber(
                domains.length
              )} domen`
            : `${formatNumber(domains.length)} domen · klik za filtriranje naslovov`}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
              <th scope="col" className="py-2.5 pl-4 pr-2 w-12 text-right font-mono">
                #
              </th>
              <th scope="col" className="py-2.5 px-3">
                <button
                  type="button"
                  onClick={() => toggleSort('domain')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  <span>Domena</span>
                  {renderSortIcon('domain')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 w-36 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('uniqueAddresses')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>Različni naslovi</span>
                  {renderSortIcon('uniqueAddresses')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 w-48 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('totalCount')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>Skupaj sporočil</span>
                  {renderSortIcon('totalCount')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 w-20 text-right">
                Delež
              </th>
              <th scope="col" className="py-2.5 px-3 w-56">
                Najpogostejši naslov
              </th>
              <th scope="col" className="py-2.5 px-3 w-28 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('lastSeenMs')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>Zadnje</span>
                  {renderSortIcon('lastSeenMs')}
                </button>
              </th>
              <th scope="col" className="py-2.5 pl-2 pr-4 w-8">
                <span className="sr-only">Odpri</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {isInitialLoading &&
              Array.from({ length: 10 }).map((_, i) => (
                <tr key={`d-skel-${i}`} className="h-10">
                  <td colSpan={8} className="px-4">
                    <span className="block h-3 w-full bg-slate-100 rounded" />
                  </td>
                </tr>
              ))}

            {!isInitialLoading && visible.length === 0 && (
              <tr>
                <td colSpan={8} className="py-14 px-6 text-center text-sm text-slate-600">
                  {search.trim()
                    ? 'Nobena domena ne ustreza iskalnemu nizu.'
                    : 'Ni najdenih domen.'}
                </td>
              </tr>
            )}

            {!isInitialLoading &&
              visible.map((dom, idx) => {
                const rank = startIndex + idx + 1;
                const barWidth =
                  maxDomainCount > 0
                    ? Math.max(2, Math.round((dom.totalCount / maxDomainCount) * 100))
                    : 0;

                return (
                  <tr
                    key={dom.domain}
                    onClick={() => onInspectDomain(dom.domain)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onInspectDomain(dom.domain);
                      }
                    }}
                    tabIndex={0}
                    className="h-10 hover:bg-slate-50 transition-colors cursor-pointer group focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700"
                  >
                    <td className="pl-4 pr-2 text-right font-mono text-slate-400 tabular-nums">
                      {formatNumber(rank)}
                    </td>
                    <td className="px-3 font-mono font-medium text-slate-900 truncate max-w-[220px]">
                      {dom.domain}
                    </td>
                    <td className="px-3 text-right font-mono text-slate-700 tabular-nums">
                      {formatNumber(dom.uniqueAddresses)}
                    </td>
                    <td className="px-3">
                      <div className="flex items-center justify-end gap-2.5">
                        <div
                          className="hidden sm:block w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0"
                          aria-hidden="true"
                        >
                          <svg
                            viewBox="0 0 100 6"
                            preserveAspectRatio="none"
                            className="h-full w-full block"
                          >
                            <rect
                              x="0"
                              y="0"
                              width={barWidth}
                              height="6"
                              fill="#1d4ed8"
                            />
                          </svg>
                        </div>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums w-12 text-right">
                          {formatNumber(dom.totalCount)}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatPercent(dom.totalCount, totalReceived)}
                    </td>
                    <td className="px-3">
                      <span
                        className="font-mono text-[11px] text-slate-600 block truncate max-w-[210px]"
                        title={`${dom.topEmail} (${dom.topEmailCount})`}
                      >
                        {dom.topEmail}
                      </span>
                    </td>
                    <td className="px-3 text-right font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDate(dom.lastSeenMs)}
                    </td>
                    <td className="pl-2 pr-4 text-right text-slate-300 group-hover:text-blue-700 transition-colors">
                      <ArrowRight className="h-3.5 w-3.5 inline-block" />
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {filtered.length > PAGE_SIZE && (
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Vrstice {formatNumber(startIndex + 1)}–
            {formatNumber(Math.min(startIndex + PAGE_SIZE, filtered.length))} od{' '}
            {formatNumber(filtered.length)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(safePage - 1)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prejšnja</span>
            </button>
            <span className="px-2 font-mono tabular-nums">
              {formatNumber(safePage)} / {formatNumber(totalPages)}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(safePage + 1)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
            >
              <span>Naslednja</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
