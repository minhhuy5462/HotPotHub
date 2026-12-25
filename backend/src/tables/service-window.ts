import { BadRequestException } from '@nestjs/common';

export function localMinute(at: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  const [h, m] = parts.split(':').map(Number);
  return h * 60 + m;
}
export function closingTime(
  r: { openTime: string; closeTime: string },
  at: Date,
  timezone: string,
) {
  const parse = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const n = localMinute(at, timezone),
    open = parse(r.openTime),
    close = parse(r.closeTime);
  const inside =
    open < close
      ? n >= open && n < close
      : open > close && (n >= open || n < close);
  if (!inside) return null;
  return new Date(
    +at +
      ((close - n + 1440) % 1440) * 60000 -
      at.getUTCSeconds() * 1000 -
      at.getUTCMilliseconds(),
  );
}
export function duration(requested: number | undefined, limit: number) {
  if (requested != null && requested > limit)
    throw new BadRequestException('Thời lượng vượt quá ' + limit + ' phút.');
  return requested ?? limit;
}
export function endOfMeal(at: Date, minutes: number, close: Date | null) {
  return new Date(
    Math.min(+at + minutes * 60000, close?.getTime() ?? Infinity),
  );
}
