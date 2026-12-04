export interface ParsedFromAddress {
  email: string;
  displayName: string;
  domain: string;
}

/**
 * Normalizes an RFC 5322 `From` header (e.g. `"Janez Novak" <Janez.Novak@Primer.si>`)
 * into a lowercase unique email address, clean display name, and domain.
 */
export function parseFromHeader(raw: string | undefined | null): ParsedFromAddress {
  if (!raw || !raw.trim()) {
    return {
      email: '(brez naslova)',
      displayName: '',
      domain: '(neznano)',
    };
  }

  const trimmed = raw.replace(/\s+/g, ' ').trim();

  // Preferred case: Display Name <user@domain.tld>
  const angleMatch = trimmed.match(/^(.*?)<\s*([^<>\s]+@[^<>\s]+)\s*>/);
  if (angleMatch) {
    const rawName = cleanDisplayName(angleMatch[1]);
    const email = normalizeEmail(angleMatch[2]);
    const domain = extractDomain(email);
    const displayName =
      rawName && rawName.toLowerCase() !== email ? rawName : '';
    return { email, displayName, domain };
  }

  // Fallback: extract any standard email token present in the header
  const bareMatch = trimmed.match(
    /([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)/
  );
  if (bareMatch) {
    const email = normalizeEmail(bareMatch[1]);
    const domain = extractDomain(email);
    // Optional comment in parentheses: user@domain.com (Janez Novak)
    const commentMatch = trimmed.match(/\(([^()]+)\)/);
    const rawName = commentMatch ? cleanDisplayName(commentMatch[1]) : '';
    const displayName =
      rawName && rawName.toLowerCase() !== email ? rawName : '';
    return { email, displayName, domain };
  }

  // Edge case: unusual/malformed header without @ (e.g. mailer-daemon local address)
  const fallbackEmail = trimmed.toLowerCase().slice(0, 120);
  return {
    email: fallbackEmail,
    displayName: '',
    domain: '(brez domene)',
  };
}

function normalizeEmail(rawEmail: string): string {
  return rawEmail
    .trim()
    .replace(/^['"`]+|['"`.,;:]+$/g, '')
    .toLowerCase();
}

function cleanDisplayName(rawName: string): string {
  let name = rawName.trim();
  // Remove wrapping single or double quotes repeatedly
  while (
    (name.startsWith('"') && name.endsWith('"') && name.length >= 2) ||
    (name.startsWith("'") && name.endsWith("'") && name.length >= 2)
  ) {
    name = name.slice(1, -1).trim();
  }
  // Unescape escaped quotes inside RFC 5322 quoted-string
  name = name.replace(/\\"/g, '"').replace(/\\\\/g, '\\').trim();
  return name;
}

function extractDomain(email: string): string {
  const atIndex = email.lastIndexOf('@');
  if (atIndex === -1 || atIndex === email.length - 1) {
    return '(brez domene)';
  }
  return email.slice(atIndex + 1).toLowerCase();
}

const SL_NUMBER_FORMAT = new Intl.NumberFormat('sl-SI');
const SL_DATE_FORMAT = new Intl.DateTimeFormat('sl-SI', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const SL_DATETIME_FORMAT = new Intl.DateTimeFormat('sl-SI', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const SL_MONTH_FORMAT = new Intl.DateTimeFormat('sl-SI', {
  month: 'short',
  year: 'numeric',
});

export function formatNumber(value: number): string {
  return SL_NUMBER_FORMAT.format(value);
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return '0,0 %';
  const pct = (part / total) * 100;
  if (pct > 0 && pct < 0.05) return '< 0,1 %';
  return `${pct.toFixed(1).replace('.', ',')} %`;
}

export function formatDate(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  return SL_DATE_FORMAT.format(new Date(ms));
}

export function formatDateTime(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  return SL_DATETIME_FORMAT.format(new Date(ms));
}

export function formatMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  return SL_MONTH_FORMAT.format(new Date(year, month - 1, 1));
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '< 1 s';
  const rounded = Math.ceil(seconds);
  if (rounded < 60) return `${rounded} s`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins < 60) {
    return secs > 0 ? `${mins} min ${secs} s` : `${mins} min`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours} h ${remMins} min` : `${hours} h`;
}

const GMAIL_LABEL_MAP: Record<string, string> = {
  INBOX: 'Prejeto',
  UNREAD: 'Neprebrano',
  STARRED: 'Z zvezdico',
  IMPORTANT: 'Pomembno',
  SENT: 'Poslano',
  DRAFT: 'Osnutek',
  SPAM: 'Vsiljena pošta',
  TRASH: 'Smeti',
  CATEGORY_PERSONAL: 'Glavno',
  CATEGORY_SOCIAL: 'Družabno',
  CATEGORY_PROMOTIONS: 'Promocije',
  CATEGORY_UPDATES: 'Posodobitve',
  CATEGORY_FORUMS: 'Forumi',
};

export function formatGmailLabel(labelId: string): string {
  return GMAIL_LABEL_MAP[labelId] ?? labelId;
}

export function formatDateIso(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  return new Date(ms).toISOString().slice(0, 10);
}
