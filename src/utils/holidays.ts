export interface BundeslandOption {
  code: string;
  name: string;
}

export const GERMAN_STATES: BundeslandOption[] = [
  { code: 'BW', name: 'Baden-Württemberg' },
  { code: 'BY', name: 'Bayern' },
  { code: 'BE', name: 'Berlin' },
  { code: 'BB', name: 'Brandenburg' },
  { code: 'HB', name: 'Bremen' },
  { code: 'HH', name: 'Hamburg' },
  { code: 'HE', name: 'Hessen' },
  { code: 'MV', name: 'Mecklenburg-Vorpommern' },
  { code: 'NI', name: 'Niedersachsen' },
  { code: 'NW', name: 'Nordrhein-Westfalen' },
  { code: 'RP', name: 'Rheinland-Pfalz' },
  { code: 'SL', name: 'Saarland' },
  { code: 'SN', name: 'Sachsen' },
  { code: 'ST', name: 'Sachsen-Anhalt' },
  { code: 'SH', name: 'Schleswig-Holstein' },
  { code: 'TH', name: 'Thüringen' },
];

export interface SchoolHolidayPeriod {
  name: string;
  start: string; // YYYY-MM-DD (inclusive)
  end: string; // YYYY-MM-DD (inclusive)
}

// Official KMK 2026/2027 holiday periods across all 16 German Bundesländer
const FALLBACK_HOLIDAYS: Record<string, SchoolHolidayPeriod[]> = {
  BW: [
    { name: 'Herbstferien', start: '2026-10-26', end: '2026-10-30' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-09' },
    { name: 'Osterferien', start: '2027-03-30', end: '2027-04-03' },
    { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-29' },
    { name: 'Sommerferien', start: '2027-07-29', end: '2027-09-11' },
  ],
  BY: [
    { name: 'Herbstferien', start: '2026-11-02', end: '2026-11-06' },
    { name: 'Weihnachtsferien', start: '2026-12-24', end: '2027-01-08' },
    { name: 'Frühjahrsferien', start: '2027-02-08', end: '2027-02-12' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-02' },
    { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-28' },
    { name: 'Sommerferien', start: '2027-08-02', end: '2027-09-13' },
  ],
  BE: [
    { name: 'Herbstferien', start: '2026-10-19', end: '2026-10-31' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-02' },
    { name: 'Winterferien', start: '2027-02-01', end: '2027-02-06' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-02' },
    { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-19' },
    { name: 'Sommerferien', start: '2027-07-01', end: '2027-08-14' },
  ],
  BB: [
    { name: 'Herbstferien', start: '2026-10-19', end: '2026-10-30' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-02' },
    { name: 'Winterferien', start: '2027-02-01', end: '2027-02-06' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-03' },
    { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-18' },
    { name: 'Sommerferien', start: '2027-07-01', end: '2027-08-14' },
  ],
  HB: [
    { name: 'Herbstferien', start: '2026-10-12', end: '2026-10-24' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-09' },
    { name: 'Winterferien', start: '2027-02-01', end: '2027-02-02' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-03' },
    { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-18' },
    { name: 'Sommerferien', start: '2027-07-08', end: '2027-08-18' },
  ],
  HH: [
    { name: 'Herbstferien', start: '2026-10-19', end: '2026-10-30' },
    { name: 'Weihnachtsferien', start: '2026-12-21', end: '2027-01-01' },
    { name: 'Winterferien', start: '2027-01-29', end: '2027-01-29' },
    { name: 'Frühjahrsferien', start: '2027-03-01', end: '2027-03-12' },
    { name: 'Pfingstferien', start: '2027-05-07', end: '2027-05-14' },
    { name: 'Sommerferien', start: '2027-07-01', end: '2027-08-11' },
  ],
  HE: [
    { name: 'Herbstferien', start: '2026-10-05', end: '2026-10-17' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-12' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-02' },
    { name: 'Sommerferien', start: '2027-06-28', end: '2027-08-06' },
  ],
  MV: [
    { name: 'Herbstferien', start: '2026-10-15', end: '2026-10-24' },
    { name: 'Weihnachtsferien', start: '2026-12-21', end: '2027-01-02' },
    { name: 'Winterferien', start: '2027-02-08', end: '2027-02-19' },
    { name: 'Osterferien', start: '2027-03-24', end: '2027-04-02' },
    { name: 'Pfingstferien', start: '2027-05-14', end: '2027-05-18' },
    { name: 'Sommerferien', start: '2027-07-05', end: '2027-08-14' },
  ],
  NI: [
    { name: 'Herbstferien', start: '2026-10-12', end: '2026-10-24' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-09' },
    { name: 'Winterferien', start: '2027-02-01', end: '2027-02-02' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-03' },
    { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-18' },
    { name: 'Sommerferien', start: '2027-07-08', end: '2027-08-18' },
  ],
  NW: [
    { name: 'Herbstferien', start: '2026-10-17', end: '2026-10-31' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-06' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-03' },
    { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-18' },
    { name: 'Sommerferien', start: '2027-07-19', end: '2027-08-31' },
  ],
  RP: [
    { name: 'Herbstferien', start: '2026-10-05', end: '2026-10-16' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-08' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-02' },
    { name: 'Sommerferien', start: '2027-06-28', end: '2027-08-06' },
  ],
  SL: [
    { name: 'Herbstferien', start: '2026-10-05', end: '2026-10-16' },
    { name: 'Weihnachtsferien', start: '2026-12-21', end: '2026-12-31' },
    { name: 'Winterferien', start: '2027-02-08', end: '2027-02-12' },
    { name: 'Osterferien', start: '2027-03-30', end: '2027-04-09' },
    { name: 'Sommerferien', start: '2027-06-28', end: '2027-08-06' },
  ],
  SN: [
    { name: 'Herbstferien', start: '2026-10-12', end: '2026-10-24' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-02' },
    { name: 'Winterferien', start: '2027-02-08', end: '2027-02-19' },
    { name: 'Osterferien', start: '2027-03-26', end: '2027-04-02' },
    { name: 'Pfingstferien', start: '2027-05-15', end: '2027-05-18' },
    { name: 'Sommerferien', start: '2027-07-10', end: '2027-08-20' },
  ],
  ST: [
    { name: 'Herbstferien', start: '2026-10-19', end: '2026-10-30' },
    { name: 'Weihnachtsferien', start: '2026-12-21', end: '2027-01-02' },
    { name: 'Winterferien', start: '2027-02-01', end: '2027-02-06' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-03-27' },
    { name: 'Pfingstferien', start: '2027-05-15', end: '2027-05-22' },
    { name: 'Sommerferien', start: '2027-07-10', end: '2027-08-20' },
  ],
  SH: [
    { name: 'Herbstferien', start: '2026-10-12', end: '2026-10-24' },
    { name: 'Weihnachtsferien', start: '2026-12-21', end: '2027-01-06' },
    { name: 'Osterferien', start: '2027-03-30', end: '2027-04-10' },
    { name: 'Pfingstferien', start: '2027-05-07', end: '2027-05-07' },
    { name: 'Sommerferien', start: '2027-07-03', end: '2027-08-14' },
  ],
  TH: [
    { name: 'Herbstferien', start: '2026-10-12', end: '2026-10-24' },
    { name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-02' },
    { name: 'Winterferien', start: '2027-02-01', end: '2027-02-06' },
    { name: 'Osterferien', start: '2027-03-22', end: '2027-04-03' },
    { name: 'Pfingstferien', start: '2027-05-07', end: '2027-05-07' },
    { name: 'Sommerferien', start: '2027-07-10', end: '2027-08-20' },
  ],
};

const apiHolidayCache = new Map<string, SchoolHolidayPeriod[]>();

export function getBundeslandName(code?: string): string {
  if (!code) return '';
  return GERMAN_STATES.find((s) => s.code === code)?.name || code;
}

export function formatHolidayDisplayName(rawName: string): string {
  const cleaned = String(rawName || '')
    .replace(/\s*\d{4}(\/\d{4})?.*$/i, '')
    .trim()
    .toLowerCase();
  if (!cleaned) return 'Schulferien';
  if (cleaned.includes('weihnacht')) return 'Weihnachtsferien';
  if (cleaned.includes('winter')) return 'Winterferien';
  if (cleaned.includes('frühjahr') || cleaned.includes('fruehjahr') || cleaned.includes('fasching')) {
    return 'Frühjahrsferien';
  }
  if (cleaned.includes('oster')) return 'Osterferien';
  if (cleaned.includes('pfingst')) return 'Pfingstferien';
  if (cleaned.includes('sommer')) return 'Sommerferien';
  if (cleaned.includes('herbst')) return 'Herbstferien';
  if (cleaned.includes('himmelfahrt')) return 'Christi Himmelfahrt';
  if (cleaned.includes('unterrichtsfrei')) return 'Unterrichtsfreie Tage';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function getFallbackHolidaysForState(stateCode?: string): SchoolHolidayPeriod[] {
  if (!stateCode) return [];
  return FALLBACK_HOLIDAYS[stateCode.toUpperCase()] || [];
}

export async function fetchHolidaysForState(
  stateCode?: string,
  years: number[] = [new Date().getFullYear()]
): Promise<SchoolHolidayPeriod[]> {
  if (!stateCode) return [];
  const normalizedCode = stateCode.toUpperCase();
  const fallback = getFallbackHolidaysForState(normalizedCode);
  const results: SchoolHolidayPeriod[] = [...fallback];

  for (const year of Array.from(new Set(years))) {
    const cacheKey = `${normalizedCode}-${year}`;
    const cached = apiHolidayCache.get(cacheKey);
    if (cached) {
      results.push(...cached);
      continue;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://ferien-api.de/api/v1/holidays/${encodeURIComponent(normalizedCode)}/${year}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);

      if (!res.ok) continue;
      const json = (await res.json()) as Array<{
        start?: string;
        end?: string;
        name?: string;
      }>;
      if (!Array.isArray(json)) continue;

      const parsed: SchoolHolidayPeriod[] = json
        .filter((item) => item.start && item.end)
        .map((item) => ({
          name: formatHolidayDisplayName(item.name || ''),
          start: String(item.start).slice(0, 10),
          end: String(item.end).slice(0, 10),
        }));

      apiHolidayCache.set(cacheKey, parsed);
      results.push(...parsed);
    } catch {
      // Fallback periods already loaded cleanly
    }
  }

  return results;
}

export function getHolidayForDate(
  periods: SchoolHolidayPeriod[],
  dateIso: string
): SchoolHolidayPeriod | null {
  if (!dateIso || periods.length === 0) return null;
  for (const period of periods) {
    if (dateIso >= period.start && dateIso <= period.end) {
      return period;
    }
  }
  return null;
}

export interface WeekHolidayStatus {
  byDay: (SchoolHolidayPeriod | null)[];
  uniqueNames: string[];
  anyHoliday: boolean;
  allDaysHoliday: boolean;
  holidayDayLabels: string[];
}

export function getHolidaysForWeek(
  periods: SchoolHolidayPeriod[],
  weekKey: string,
  dayNames: readonly string[]
): WeekHolidayStatus {
  const byDay: (SchoolHolidayPeriod | null)[] = [];
  const namesSet = new Set<string>();
  const holidayDayLabels: string[] = [];

  for (let i = 0; i < 5; i++) {
    const d = new Date((weekKey || new Date().toISOString().slice(0, 10)) + 'T12:00:00');
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const match = getHolidayForDate(periods, iso);
    byDay.push(match);
    if (match) {
      namesSet.add(match.name);
      const dateStr = d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
      holidayDayLabels.push(`${dayNames[i] || ''} (${dateStr})`);
    }
  }

  const holidayCount = byDay.filter(Boolean).length;
  return {
    byDay,
    uniqueNames: Array.from(namesSet),
    anyHoliday: holidayCount > 0,
    allDaysHoliday: holidayCount === 5,
    holidayDayLabels,
  };
}
