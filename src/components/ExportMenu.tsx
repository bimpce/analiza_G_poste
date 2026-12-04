import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Copy, Download, FileJson, Printer } from 'lucide-react';
import { formatNumber } from '../utils/emailParser';

interface ExportMenuProps {
  totalSendersCount: number;
  filteredSendersCount: number;
  domainsCount: number;
  isFiltered: boolean;
  onExportAllCsv: () => void;
  onExportFilteredCsv: () => void;
  onExportDomainsCsv: () => void;
  onExportJson: () => void;
  onCopyTsv: () => void;
  onPrint: () => void;
}

export function ExportMenu({
  totalSendersCount,
  filteredSendersCount,
  domainsCount,
  isFiltered,
  onExportAllCsv,
  onExportFilteredCsv,
  onExportDomainsCsv,
  onExportJson,
  onCopyTsv,
  onPrint,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Izvozi poročilo</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-80" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-72 rounded-lg border border-slate-200 bg-white shadow-lg py-1.5 z-30"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportAllCsv)}
            className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900">
                CSV — vsi pošiljatelji ({formatNumber(totalSendersCount)})
              </p>
              <p className="text-[11px] text-slate-500">
                UTF-8 s podporo za šumnike v Excelu
              </p>
            </div>
          </button>

          {isFiltered && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(onExportFilteredCsv)}
              className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900">
                  CSV — samo filtrirani ({formatNumber(filteredSendersCount)})
                </p>
                <p className="text-[11px] text-slate-500">
                  Trenutni pogled tabele pošiljateljev
                </p>
              </div>
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportDomainsCsv)}
            className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900">
                CSV — po domenah ({formatNumber(domainsCount)})
              </p>
              <p className="text-[11px] text-slate-500">
                Združeno po domeni in številu naslovov
              </p>
            </div>
          </button>

          <div className="my-1.5 border-t border-slate-200" />

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportJson)}
            className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <FileJson className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900">
                JSON — polno poročilo
              </p>
              <p className="text-[11px] text-slate-500">
                Vključuje metapodatke zajema in domene
              </p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onCopyTsv)}
            className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Copy className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900">
                Kopiraj za preglednice (TSV)
              </p>
              <p className="text-[11px] text-slate-500">
                Prilepi neposredno v Google Sheets ali Excel
              </p>
            </div>
          </button>

          <div className="my-1.5 border-t border-slate-200" />

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onPrint)}
            className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Printer className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900">
                Natisni / Shrani PDF
              </p>
              <p className="text-[11px] text-slate-500">
                Čist vodoravni izpis tabele in povzetka
              </p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
