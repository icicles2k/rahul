export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const MAX_TIMEOUT = 28 * DAY;
const UNITS: Record<string, number> = { s: SECOND, m: MINUTE, h: HOUR, d: DAY, w: 7 * DAY };
const NAMES: [string, number][] = [['month', 30 * DAY], ['week', 7 * DAY], ['day', DAY], ['hour', HOUR], ['minute', MINUTE], ['second', SECOND]];
export const unix = (date: Date | number) => Math.floor(Number(date) / 1000);
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
export const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);
export function parseDuration(input: string): number | null {
  const text = input.toLowerCase();
  if (!/^(\d+[smhdw])+$/.test(text)) return null;
  const total = [...text.matchAll(/(\d+)([smhdw])/g)].reduce((sum, [, n, unit]) => sum + Number(n) * UNITS[unit], 0);
  return total > 0 && Number.isSafeInteger(total) ? total : null;
}
export function duration(ms: number): string {
  let rest = Math.round(ms / SECOND) * SECOND;
  const first = NAMES.findIndex(([name, size]) => rest >= size * (name === 'month' ? 2 : 1));
  if (first < 0) return 'less than a second';
  return NAMES.slice(first, first + 2)
    .map(([name, size]) => {
      const value = Math.floor(rest / size);
      rest %= size;
      return value ? plural(value, name) : '';
    })
    .filter(Boolean)
    .join(' ');
}
