import type { DomainRecord, ScanConfig, ScanProgress, SenderRecord } from '../types/gmail';
import { formatDateIso } from './emailParser';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // Neutralize formula injection if opened in spreadsheet software
  const safeStr = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n;]/.test(safeStr)) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
}

function escapeTsvCell(value: string | number): string {
  const str = String(value).replace(/[\t\r\n]+/g, ' ');
  return /^[=+\-@]/.test(str) ? `'${str}` : str;
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function getDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportSendersCsv(
  senders: SenderRecord[],
  totalReceived: number,
  suffix = ''
): void {
  const headers = [
    'Mesto',
    'E-poštni naslov',
    'Prikazno ime',
    'Domena',
    'Število sporočil',
    'Delež (%)',
    'Neprebrano',
    'Prvo prejeto',
    'Zadnje prejeto',
  ];

  const rows = senders.map((s, idx) => {
    const share = totalReceived > 0 ? ((s.count / totalReceived) * 100).toFixed(2) : '0.00';
    return [
      idx + 1,
      s.email,
      s.primaryName,
      s.domain,
      s.count,
      share,
      s.unreadCount,
      formatDateIso(s.firstSeenMs),
      formatDateIso(s.lastSeenMs),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // UTF-8 BOM ensures Excel properly displays Slovenian characters (č, š, ž)
  const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const tag = suffix ? `-${suffix}` : '';
  triggerDownload(csv, `gmail-posiljatelji${tag}-${getDateStamp()}.csv`, 'text/csv;charset=utf-8;');
}

export function exportDomainsCsv(
  domains: DomainRecord[],
  totalReceived: number
): void {
  const headers = [
    'Mesto',
    'Domena',
    'Različni naslovi',
    'Skupaj sporočil',
    'Delež (%)',
    'Neprebrano',
    'Najpogostejši naslov',
    'Zadnje prejeto',
  ];

  const rows = domains.map((d, idx) => {
    const share = totalReceived > 0 ? ((d.totalCount / totalReceived) * 100).toFixed(2) : '0.00';
    return [
      idx + 1,
      d.domain,
      d.uniqueAddresses,
      d.totalCount,
      share,
      d.unreadCount,
      d.topEmail,
      formatDateIso(d.lastSeenMs),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  triggerDownload(csv, `gmail-domene-${getDateStamp()}.csv`, 'text/csv;charset=utf-8;');
}

export function exportReportJson(params: {
  accountEmail: string;
  config: ScanConfig;
  progress: ScanProgress;
  senders: SenderRecord[];
  domains: DomainRecord[];
}): void {
  const total = params.progress.receivedCount;
  const payload = {
    generatedAt: new Date().toISOString(),
    account: params.accountEmail,
    scanStatus: params.progress.status,
    settings: {
      includeSent: params.config.includeSent,
      includeSpamTrash: params.config.includeSpamTrash,
      dateCutoff: params.config.dateCutoff,
      customCutoffDate:
        params.config.dateCutoff === 'custom' ? params.config.customCutoffDate : null,
      maxMessages: params.config.maxMessages,
    },
    summary: {
      processedMessages: params.progress.processedCount,
      receivedMessages: total,
      skippedSentOrDraft: params.progress.skippedSentOrDraft,
      skippedOlder: params.progress.skippedOlder,
      failedMessages: params.progress.failedCount,
      uniqueSenders: params.senders.length,
      uniqueDomains: params.domains.length,
    },
    senders: params.senders.map((s, idx) => ({
      rank: idx + 1,
      email: s.email,
      displayName: s.primaryName || null,
      allDisplayNames: s.displayNames,
      domain: s.domain,
      count: s.count,
      sharePercent: total > 0 ? Number(((s.count / total) * 100).toFixed(3)) : 0,
      unreadCount: s.unreadCount,
      firstSeen: formatDateIso(s.firstSeenMs),
      lastSeen: formatDateIso(s.lastSeenMs),
    })),
    domains: params.domains.map((d, idx) => ({
      rank: idx + 1,
      domain: d.domain,
      uniqueAddresses: d.uniqueAddresses,
      totalCount: d.totalCount,
      sharePercent: total > 0 ? Number(((d.totalCount / total) * 100).toFixed(3)) : 0,
      topEmail: d.topEmail,
      lastSeen: formatDateIso(d.lastSeenMs),
    })),
  };

  const json = JSON.stringify(payload, null, 2);
  triggerDownload(
    json,
    `gmail-porocilo-${getDateStamp()}.json`,
    'application/json;charset=utf-8;'
  );
}

export async function copySendersTsv(
  senders: SenderRecord[],
  totalReceived: number
): Promise<void> {
  const headers = [
    'Mesto',
    'E-poštni naslov',
    'Prikazno ime',
    'Domena',
    'Število sporočil',
    'Delež (%)',
    'Prvo prejeto',
    'Zadnje prejeto',
  ];

  const rows = senders.map((s, idx) => {
    const share =
      totalReceived > 0
        ? ((s.count / totalReceived) * 100).toFixed(2).replace('.', ',')
        : '0,00';
    return [
      idx + 1,
      s.email,
      s.primaryName,
      s.domain,
      s.count,
      share,
      formatDateIso(s.firstSeenMs),
      formatDateIso(s.lastSeenMs),
    ]
      .map(escapeTsvCell)
      .join('\t');
  });

  const tsv = [headers.join('\t'), ...rows].join('\n');
  await navigator.clipboard.writeText(tsv);
}
