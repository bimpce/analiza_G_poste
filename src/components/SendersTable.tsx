import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import type {
  SenderRecord,
  SenderSortField,
  SortDirection,
} from '../types/gmail';
import { formatDate, formatNumber, formatPercent } from '../utils/emailParser';

interface SendersTableProps {
  rows: SenderRecord[];
  totalUnfilteredCount: number;
  totalReceived: number;
  maxSenderCount: number;
  isInitialLoading: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  minCount: number;
  onMinCountChange: (value: number) => void;
  onlyUnread: boolean;
  onOnlyUnreadChange: (value: boolean) => void;
  domainFilter: string | null;
  onClearDomainFilter: () => void;
  sortField: SenderSortField;
  sortDir: SortDirection;
  onToggleSort: (field: SenderSortField) => void;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onClearAllFilters: () => void;
  onSelectSender: (sender: SenderRecord) => void;
  selectedEmail: string | null;
}

const MIN_COUNT_OPTIONS = [1, 2, 5, 10, 50];
const PAGE_SIZE_OPTIONS = [50, 100, 250];

export function SendersTable({
  rows,
  totalUnfilteredCount,
  totalReceived,
  maxSenderCount,
  isInitialLoading,
  searchQuery,
  onSearchChange,
  minCount,
  onMinCountChange,
  onlyUnread,
  onOnlyUnreadChange,
  domainFilter,
  onClearDomainFilter,
  sortField,
  sortDir,
  onToggleSort,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onClearAllFilters,
  onSelectSender,
  selectedEmail,
}: SendersTableProps) {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const visibleRows = rows.slice(startIndex, startIndex + pageSize);

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    minCount > 1 ||
    onlyUnread ||
    domainFilter !== null;

  const filteredMessagesSum = rows.reduce((acc, r) => acc + r.count, 0);

  const renderSortIcon = (field: SenderSortField) => {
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
      aria-label="Tabela pošiljateljev"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Išči naslov, ime ali domeno …"
              aria-label="Išči pošiljatelje"
              className="w-full rounded-md border border-slate-200 bg-white pl-8 pr-8 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Počisti iskanje"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Najmanjše število sporočil"
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md w-fit shrink-0"
          >
            {MIN_COUNT_OPTIONS.map((opt) => {
              const active = minCount === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onMinCountChange(opt)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt === 1 ? 'Vsi' : `≥ ${opt}`}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onOnlyUnreadChange(!onlyUnread)}
            aria-pressed={onlyUnread}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 w-fit ${
              onlyUnread
                ? 'border-blue-200 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Samo z neprebranimi
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-mono tabular-nums shrink-0">
          <span>
            {hasActiveFilter
              ? `Prikazano ${formatNumber(rows.length)} od ${formatNumber(
                  totalUnfilteredCount
                )} naslovov`
              : `${formatNumber(rows.length)} naslovov`}
          </span>
          {hasActiveFilter && rows.length > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{formatNumber(filteredMessagesSum)} spor.</span>
            </>
          )}
        </div>
      </div>

      {/* Active domain filter notice */}
      {domainFilter && (
        <div className="px-4 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 text-xs">
          <div className="text-slate-700 truncate">
            Filtrirano po domeni:{' '}
            <span className="font-mono font-semibold text-slate-900">
              {domainFilter}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearDomainFilter}
            className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            <span>Odstrani filter domene</span>
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
              <th scope="col" className="py-2.5 pl-4 pr-2 w-12 text-right font-mono">
                #
              </th>
              <th scope="col" className="py-2.5 px-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('email')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  <span>E-poštni naslov / pošiljatelj</span>
                  {renderSortIcon('email')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 w-44">
                <button
                  type="button"
                  onClick={() => onToggleSort('domain')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  <span>Domena</span>
                  {renderSortIcon('domain')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 w-48 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSort('count')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>Število sporočil</span>
                  {renderSortIcon('count')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 w-20 text-right">
                Delež
              </th>
              <th scope="col" className="py-2.5 px-3 w-24 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSort('unreadCount')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>Nepreb.</span>
                  {renderSortIcon('unreadCount')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 w-28 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSort('firstSeenMs')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>Prvo</span>
                  {renderSortIcon('firstSeenMs')}
                </button>
              </th>
              <th scope="col" className="py-2.5 pl-3 pr-4 w-28 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSort('lastSeenMs')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>Zadnje</span>
                  {renderSortIcon('lastSeenMs')}
                </button>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {isInitialLoading &&
              Array.from({ length: 12 }).map((_, i) => (
                <tr key={`skeleton-${i}`} className="h-11">
                  <td className="pl-4 pr-2 text-right">
                    <span className="inline-block h-3 w-5 bg-slate-100 rounded" />
                  </td>
                  <td className="px-3">
                    <span className="inline-block h-3 w-56 bg-slate-100 rounded" />
                  </td>
                  <td className="px-3">
                    <span className="inline-block h-3 w-28 bg-slate-100 rounded" />
                  </td>
                  <td className="px-3 text-right">
                    <span className="inline-block h-3 w-24 bg-slate-100 rounded" />
                  </td>
                  <td className="px-3 text-right">
                    <span className="inline-block h-3 w-10 bg-slate-100 rounded" />
                  </td>
                  <td className="px-3 text-right">
                    <span className="inline-block h-3 w-8 bg-slate-100 rounded" />
                  </td>
                  <td className="px-3 text-right">
                    <span className="inline-block h-3 w-16 bg-slate-100 rounded" />
                  </td>
                  <td className="pl-3 pr-4 text-right">
                    <span className="inline-block h-3 w-16 bg-slate-100 rounded" />
                  </td>
                </tr>
              ))}

            {!isInitialLoading && visibleRows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-14 px-6 text-center">
                  <p className="text-sm font-medium text-slate-900">
                    {hasActiveFilter
                      ? 'Noben pošiljatelj ne ustreza izbranim filtrom.'
                      : 'V izbranem obsegu ni bilo najdenih prispelih sporočil.'}
                  </p>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={onClearAllFilters}
                      className="mt-3 inline-flex items-center px-3.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Počisti filtre
                    </button>
                  )}
                </td>
              </tr>
            )}

            {!isInitialLoading &&
              visibleRows.map((sender, idx) => {
                const rank = startIndex + idx + 1;
                const barRatio =
                  maxSenderCount > 0
                    ? Math.max(0.02, sender.count / maxSenderCount)
                    : 0;
                const isSelected = selectedEmail === sender.email;

                return (
                  <tr
                    key={sender.email}
                    onClick={() => onSelectSender(sender)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSender(sender);
                      }
                    }}
                    tabIndex={0}
                    className={`h-11 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 ${
                      isSelected
                        ? 'bg-blue-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="pl-4 pr-2 text-right font-mono text-slate-400 tabular-nums align-middle">
                      {formatNumber(rank)}
                    </td>
                    <td className="px-3 py-1.5 align-middle max-w-0 w-full">
                      <div className="flex flex-col min-w-0">
                        <span
                          className="font-mono text-xs font-medium text-slate-900 truncate"
                          title={sender.email}
                        >
                          {sender.email}
                        </span>
                        {sender.primaryName && (
                          <span
                            className="text-[11px] text-slate-500 truncate"
                            title={sender.primaryName}
                          >
                            {sender.primaryName}
                            {sender.displayNames.length > 1
                              ? ` (+${sender.displayNames.length - 1})`
                              : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 align-middle">
                      <span
                        className="font-mono text-[11px] text-slate-600 block truncate max-w-[164px]"
                        title={sender.domain}
                      >
                        {sender.domain}
                      </span>
                    </td>
                    <td className="px-3 align-middle">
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
                              width={Math.max(2, Math.round(barRatio * 100))}
                              height="6"
                              fill="#1d4ed8"
                            />
                          </svg>
                        </div>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums w-12 text-right">
                          {formatNumber(sender.count)}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 text-right font-mono text-slate-600 tabular-nums align-middle whitespace-nowrap">
                      {formatPercent(sender.count, totalReceived)}
                    </td>
                    <td className="px-3 text-right font-mono tabular-nums align-middle">
                      <span
                        className={
                          sender.unreadCount > 0
                            ? 'text-blue-700 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        {sender.unreadCount > 0
                          ? formatNumber(sender.unreadCount)
                          : '—'}
                      </span>
                    </td>
                    <td className="px-3 text-right font-mono text-[11px] text-slate-500 tabular-nums align-middle whitespace-nowrap">
                      {formatDate(sender.firstSeenMs)}
                    </td>
                    <td className="pl-3 pr-4 text-right font-mono text-[11px] text-slate-600 tabular-nums align-middle whitespace-nowrap">
                      {formatDate(sender.lastSeenMs)}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* Pagination footer */}
      {rows.length > 0 && (
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>
              Vrstice {formatNumber(startIndex + 1)}–
              {formatNumber(Math.min(startIndex + pageSize, rows.length))} od{' '}
              {formatNumber(rows.length)}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <label htmlFor="senders-page-size" className="font-sans text-slate-500">
              Na stran:
            </label>
            <select
              id="senders-page-size"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prejšnja</span>
            </button>
            <span className="px-2 font-mono text-xs tabular-nums text-slate-600">
              {formatNumber(safePage)} / {formatNumber(totalPages)}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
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
