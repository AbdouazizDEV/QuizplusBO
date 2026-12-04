export const ABSENT = 'Non renseigné';

export function formatDate(value?: string | null, withTime = true): string {
  if (!value) return ABSENT;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const date = d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  if (!withTime) return date;
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${date} • ${time}`;
}

export function formatDateRange(start?: string | null, end?: string | null): string {
  if (!start && !end) return ABSENT;
  if (!start) return formatDate(end, false);
  if (!end) return formatDate(start, false);
  return `${formatDate(start, false)} au ${formatDate(end, false)}`;
}

export function formatDuration(ms?: number | null): string {
  if (ms === null || ms === undefined) return ABSENT;
  const seconds = ms / 1000;
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(seconds)} s`;
}

export function truncate(value?: string | null, max = 60): string {
  if (!value) return '';
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatNumber(n?: number | null): string {
  if (n === null || n === undefined) return ABSENT;
  return new Intl.NumberFormat('fr-FR').format(n);
}
