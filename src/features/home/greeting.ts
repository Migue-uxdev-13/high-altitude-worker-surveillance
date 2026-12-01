import dayjs from 'dayjs';

/** Home greeting (DS39) by local hour: morning 05–11, afternoon 12–18, evening otherwise. */
export function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 19) return 'Good afternoon';
  return 'Good evening';
}

/** `Tuesday, 1 Dec 2026`. */
export function formatLongDate(date: Date): string {
  return dayjs(date).format('dddd, D MMM YYYY');
}

/** Recently opened times: `Today, 08:40` or `30 Nov 2026, 17:15`. */
export function formatOpenedAt(iso: string, now: Date): string {
  const d = dayjs(iso);
  if (!d.isValid()) return '';
  return d.isSame(now, 'day') ? `Today, ${d.format('HH:mm')}` : d.format('D MMM YYYY, HH:mm');
}
