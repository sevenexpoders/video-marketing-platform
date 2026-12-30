import { describe, expect, it } from 'vitest';
import { formatTimestamp, parseTimestamp, systemTimeZone, usableTimeZone } from './format';

const text = (iso: string, format: 'date' | 'dateTime', zone?: string | null) =>
  formatTimestamp(iso, format, zone)?.text;

describe('formatTimestamp in a local time zone', () => {
  const iso = '2026-12-30T13:20:00.000Z';

  it.each([
    ['Asia/Kolkata', '30 December 2026 at 18:50 GMT+5:30'],
    ['Pacific/Chatham', '31 December 2026 at 03:05 GMT+13:45'],
    ['America/New_York', '30 December 2026 at 08:20 GMT-5'],
    ['Europe/London', '30 December 2026 at 13:20 GMT+0'],
  ])('writes date and time in %s', (zone, expected) => {
    const formatted = formatTimestamp(iso, 'dateTime', zone);
    expect(formatted).toEqual({
      text: expected,
      title: expected,
      timeZone: zone,
      isUtcFallback: false,
    });
  });

  it('writes the date alone, in long British English', () => {
    expect(text(iso, 'date', 'Asia/Kolkata')).toBe('30 December 2026');
    expect(formatTimestamp(iso, 'date', 'Asia/Kolkata')?.title).toBe(
      '30 December 2026 at 18:50 GMT+5:30',
    );
  });

  it('moves the date across midnight where the zone does', () => {
    // 20:00 UTC is already tomorrow in Kolkata and Chatham.
    expect(text('2026-12-30T20:00:00.000Z', 'date', 'Asia/Kolkata')).toBe('31 December 2026');
    expect(text('2026-12-30T20:00:00.000Z', 'date', 'Pacific/Chatham')).toBe('31 December 2026');
    // 02:00 UTC is still yesterday in New York.
    expect(text('2026-12-31T02:00:00.000Z', 'dateTime', 'America/New_York')).toBe(
      '30 December 2026 at 21:00 GMT-5',
    );
    // New year: a different year on either side.
    expect(text('2027-01-01T03:00:00.000Z', 'date', 'America/New_York')).toBe('31 December 2026');
    expect(text('2026-12-31T19:00:00.000Z', 'date', 'Asia/Kolkata')).toBe('1 January 2027');
  });

  it('follows daylight saving time in New York', () => {
    // Clocks go forward at 02:00 local on 14 March 2027.
    expect(text('2027-03-14T06:59:00.000Z', 'dateTime', 'America/New_York')).toBe(
      '14 March 2027 at 01:59 GMT-5',
    );
    expect(text('2027-03-14T07:00:00.000Z', 'dateTime', 'America/New_York')).toBe(
      '14 March 2027 at 03:00 GMT-4',
    );
    // Clocks go back at 02:00 local on 7 November 2027: 01:30 happens twice.
    expect(text('2027-11-07T05:30:00.000Z', 'dateTime', 'America/New_York')).toBe(
      '7 November 2027 at 01:30 GMT-4',
    );
    expect(text('2027-11-07T06:30:00.000Z', 'dateTime', 'America/New_York')).toBe(
      '7 November 2027 at 01:30 GMT-5',
    );
  });

  it('follows daylight saving time in Chatham (southern hemisphere, 45-minute offsets)', () => {
    expect(text('2027-06-30T13:20:00.000Z', 'dateTime', 'Pacific/Chatham')).toBe(
      '1 July 2027 at 02:05 GMT+12:45',
    );
    // Summer time ends on 4 April 2027 at 03:45 local (14:00 UTC the day before).
    expect(text('2027-04-03T13:59:00.000Z', 'dateTime', 'Pacific/Chatham')).toBe(
      '4 April 2027 at 03:44 GMT+13:45',
    );
    expect(text('2027-04-03T14:00:00.000Z', 'dateTime', 'Pacific/Chatham')).toBe(
      '4 April 2027 at 02:45 GMT+12:45',
    );
  });

  it('has no daylight saving time in Kolkata', () => {
    expect(text('2027-07-01T00:00:00.000Z', 'dateTime', 'Asia/Kolkata')).toBe(
      '1 July 2027 at 05:30 GMT+5:30',
    );
  });
});

describe('formatTimestamp without a usable time zone', () => {
  it.each([undefined, null, '', 'Mars/Olympus', 'not a zone', 'GMT+5:30'])(
    'falls back to UTC and says so (%j)',
    (zone) => {
      expect(formatTimestamp('2026-12-30T23:20:00.000Z', 'dateTime', zone)).toEqual({
        text: '30 December 2026 at 23:20 UTC',
        title: '30 December 2026 at 23:20 UTC',
        timeZone: 'UTC',
        isUtcFallback: true,
      });
      expect(text('2026-12-30T23:20:00.000Z', 'date', zone)).toBe('30 December 2026 (UTC)');
    },
  );
});

describe('invalid timestamps', () => {
  it.each(['', '   ', 'not a date', '2026-13-45T99:00:00Z', 'NaN'])(
    'are not formatted (%j)',
    (iso) => {
      expect(parseTimestamp(iso)).toBeNull();
      expect(formatTimestamp(iso, 'date', 'Asia/Kolkata')).toBeNull();
      expect(formatTimestamp(iso, 'dateTime')).toBeNull();
    },
  );

  it('accept anything that is not a string without throwing', () => {
    expect(formatTimestamp(null, 'date')).toBeNull();
    expect(formatTimestamp(undefined, 'dateTime', 'Asia/Kolkata')).toBeNull();
    expect(parseTimestamp(42 as unknown as string)).toBeNull();
  });
});

describe('time zones', () => {
  it('accepts IANA zones and refuses others', () => {
    expect(usableTimeZone('Asia/Kolkata')).toBe('Asia/Kolkata');
    expect(usableTimeZone('Pacific/Chatham')).toBe('Pacific/Chatham');
    expect(usableTimeZone('Mars/Olympus')).toBeNull();
    expect(usableTimeZone(undefined)).toBeNull();
  });

  it('reads the runtime zone', () => {
    expect(usableTimeZone(systemTimeZone())).toBe(systemTimeZone());
  });
});
