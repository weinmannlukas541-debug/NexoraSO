import type { Lesson, School, Teacher, WeekOverride } from '../types/nexora';

export const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'] as const;
export const SHORT_DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr'] as const;
export const TIMES = ['08:00', '08:45', '09:40', '10:25', '11:20', '12:05', '13:00', '13:45'] as const;
export const TIME_ENDINGS = ['08:45', '09:30', '10:25', '11:10', '12:05', '12:50', '13:45', '14:30'] as const;
export const MAX_WEEKS_AHEAD = 2;

export const DEFAULT_SUBJECTS = [
  'Mathematik',
  'Deutsch',
  'Englisch',
  'Biologie',
  'Chemie',
  'Physik',
  'Geschichte',
  'Erdkunde',
  'Sport',
  'Musik',
  'Kunst',
  'Informatik',
  'Französisch',
  'Spanisch',
  'Religion',
  'Ethik',
];

export interface LessonColorOption {
  id: string;
  label: string;
  legacyStyle: string;
  surfaceClass: string;
  dotColor: string;
}

export const LESSON_COLORS: LessonColorOption[] = [
  {
    id: 'blue',
    label: 'Blau',
    legacyStyle: 'border-left:4px solid #3b82f6;background:rgba(37,99,235,0.15);color:#60a5fa;',
    surfaceClass: 'bg-blue-500/12 border-blue-500/35 text-blue-800 dark:text-blue-200',
    dotColor: '#3b82f6',
  },
  {
    id: 'sky',
    label: 'Hellblau',
    legacyStyle: 'border-left:4px solid #60a5fa;background:rgba(59,130,246,0.1);color:#93c5fd;',
    surfaceClass: 'bg-sky-500/12 border-sky-500/35 text-sky-800 dark:text-sky-200',
    dotColor: '#38bdf8',
  },
  {
    id: 'emerald',
    label: 'Grün',
    legacyStyle: 'border-left:4px solid #10b981;background:rgba(16,185,129,0.15);color:#6ee7b7;',
    surfaceClass: 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-200',
    dotColor: '#10b981',
  },
  {
    id: 'teal',
    label: 'Türkis',
    legacyStyle: 'border-left:4px solid #14b8a6;background:rgba(20,184,166,0.2);color:#5eead4;',
    surfaceClass: 'bg-teal-500/12 border-teal-500/35 text-teal-800 dark:text-teal-200',
    dotColor: '#14b8a6',
  },
  {
    id: 'amber',
    label: 'Orange / Gelb',
    legacyStyle: 'border-left:4px solid #f59e0b;background:rgba(245,158,11,0.2);color:#fcd34d;',
    surfaceClass: 'bg-amber-500/14 border-amber-500/35 text-amber-900 dark:text-amber-200',
    dotColor: '#f59e0b',
  },
  {
    id: 'brown',
    label: 'Bernstein',
    legacyStyle: 'border-left:4px solid #d97706;background:rgba(180,83,9,0.25);color:#fde68a;',
    surfaceClass: 'bg-orange-500/14 border-orange-500/35 text-orange-900 dark:text-orange-200',
    dotColor: '#d97706',
  },
  {
    id: 'purple',
    label: 'Violett',
    legacyStyle: 'border-left:4px solid #9333ea;background:rgba(147,51,234,0.2);color:#c084fc;',
    surfaceClass: 'bg-purple-500/14 border-purple-500/35 text-purple-900 dark:text-purple-200',
    dotColor: '#9333ea',
  },
  {
    id: 'red',
    label: 'Rot',
    legacyStyle: 'border-left:4px solid #ef4444;background:rgba(239,68,68,0.15);color:#fca5a5;',
    surfaceClass: 'bg-rose-500/12 border-rose-500/35 text-rose-800 dark:text-rose-200',
    dotColor: '#ef4444',
  },
  {
    id: 'slate',
    label: 'Grau',
    legacyStyle: 'border-left:4px solid #64748b;background:rgba(100,116,139,0.2);color:#cbd5e1;',
    surfaceClass: 'bg-slate-500/12 border-slate-500/35 text-slate-800 dark:text-slate-200',
    dotColor: '#64748b',
  },
];

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = String(hex || '').trim().replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function buildCustomLessonStyle(hex: string): string {
  const preset = LESSON_COLORS.find((c) => c.dotColor.toLowerCase() === hex.toLowerCase());
  if (preset) return preset.legacyStyle;
  const rgb = hexToRgb(hex);
  if (!rgb) return LESSON_COLORS[0].legacyStyle;
  return `border-left:4px solid ${hex};background:rgba(${rgb.r},${rgb.g},${rgb.b},0.16);color:${hex};`;
}

export function extractHexFromLessonStyle(rawStyle: string): string {
  const s = rawStyle || '';
  const preset = LESSON_COLORS.find((c) => c.legacyStyle === s);
  if (preset) return preset.dotColor;
  const hexMatch = s.match(/#[0-9a-fA-F]{6}/);
  if (hexMatch) return hexMatch[0];
  return matchLessonColor(s).dotColor;
}

export function matchLessonColor(rawStyle: string): LessonColorOption & { customHex?: string } {
  const s = rawStyle || '';
  const exact = LESSON_COLORS.find((c) => c.legacyStyle === s);
  if (exact) return exact;
  if (s.includes('59,130,246,0.1')) return LESSON_COLORS[1];
  if (s.includes('16,185,129')) return LESSON_COLORS[2];
  if (s.includes('14b8a6')) return LESSON_COLORS[3];
  if (s.includes('245,158,11')) return LESSON_COLORS[4];
  if (s.includes('180,83,9') || s.includes('d97706')) return LESSON_COLORS[5];
  if (s.includes('147,51,234')) return LESSON_COLORS[6];
  if (s.includes('239,68,68')) return LESSON_COLORS[7];
  if (s.includes('64748b') || s.includes('100,116,139')) return LESSON_COLORS[8];

  const hexMatch = s.match(/#[0-9a-fA-F]{6}/);
  if (hexMatch) {
    return {
      id: 'custom',
      label: 'Eigene Farbe',
      legacyStyle: s,
      surfaceClass: '',
      dotColor: hexMatch[0],
      customHex: hexMatch[0],
    };
  }
  return LESSON_COLORS[0];
}

export function getWeekDayDateLabel(weekKey: string, dayIndex: number): string {
  const d = new Date((weekKey || getWeekKey(0)) + 'T12:00:00');
  d.setDate(d.getDate() + dayIndex);
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}

export function parseLessonMeta(raw: string): { note: string; color: string; isExam: boolean } {
  const prefix = '__UNTAS_META__';
  const defaultColor = LESSON_COLORS[0].legacyStyle;
  const str = String(raw || '');
  if (!str.startsWith(prefix)) {
    return { note: str, color: defaultColor, isExam: false };
  }
  const nl = str.indexOf('\n');
  try {
    const meta = JSON.parse(str.slice(prefix.length, nl < 0 ? undefined : nl));
    return {
      note: nl < 0 ? '' : str.slice(nl + 1),
      color: meta.color || defaultColor,
      isExam: Boolean(meta.isExam),
    };
  } catch {
    return { note: str, color: defaultColor, isExam: false };
  }
}

export function packLessonNote(note: string, color: string, isExam: boolean): string {
  return (
    '__UNTAS_META__' +
    JSON.stringify({
      color: color || LESSON_COLORS[0].legacyStyle,
      isExam: Boolean(isExam),
    }) +
    '\n' +
    String(note || '')
  );
}

export function getMonday(d: Date = new Date()): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(date.setDate(diff));
}

export function getWeekKey(offset = 0): string {
  const monday = getMonday(new Date());
  monday.setDate(monday.getDate() + offset * 7);
  return monday.toISOString().slice(0, 10);
}

export function getWeekDisplayLabel(offset = 0): string {
  const monday = getMonday(new Date());
  monday.setDate(monday.getDate() + offset * 7);
  const friday = new Date(monday);
  friday.setDate(friday.getDate() + 4);
  const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' };
  return (
    `${monday.toLocaleDateString('de-DE', options)} – ${friday.toLocaleDateString('de-DE', options)}` +
    (offset === 0 ? ' (Aktuelle Woche)' : '')
  );
}

export function getWeekBounds(weekKey: string): { start: string; end: string } {
  const monday = new Date((weekKey || getWeekKey(0)) + 'T12:00:00');
  const friday = new Date(monday);
  friday.setDate(friday.getDate() + 4);
  return {
    start: monday.toISOString().slice(0, 10),
    end: friday.toISOString().slice(0, 10),
  };
}

export function getSchoolSubjects(schools: School[], schoolId?: string): string[] {
  const s = schools.find((x) => x.id === schoolId);
  const subs = new Set<string>(DEFAULT_SUBJECTS);
  if (s) {
    s.lessons.forEach((l) => {
      if (l.subject) subs.add(l.subject.trim());
    });
  }
  return Array.from(subs).sort((a, b) => a.localeCompare(b, 'de'));
}

export function normalizeTeacherName(v: string): string {
  return String(v || '')
    .toLowerCase()
    .replace(/\b(herr|frau|teacher|lehrer|lehrerin)\b/g, '')
    .replace(/[^a-z0-9äöüß]+/g, '')
    .trim();
}

export function teacherOwnsLesson(lesson: Lesson, teacher?: Teacher | null): boolean {
  if (!lesson || !teacher) return false;
  const assigned = normalizeTeacherName(lesson.teacher);
  const names = [teacher.name, teacher.username].map(normalizeTeacherName).filter(Boolean);
  return Boolean(assigned) && names.includes(assigned);
}

export function getLessonOverride(
  weekOverrides: WeekOverride[],
  lessonId: string,
  week: string
): WeekOverride {
  return (
    weekOverrides.find((o) => o.lessonId === lessonId && o.week === week) || {
      id: '',
      lessonId,
      week,
      status: 'normal',
      subTeacher: '',
      subRoom: '',
      note: '',
      isExam: null,
      homeworkId: '',
    }
  );
}

export function areLessonsMergeable(
  a: Lesson,
  b: Lesson,
  weekOverrides: WeekOverride[],
  week: string
): boolean {
  if (!a || !b) return false;
  const sa = getLessonOverride(weekOverrides, a.id, week);
  const sb = getLessonOverride(weekOverrides, b.id, week);
  const examA = sa.isExam !== null ? sa.isExam : a.isExam;
  const examB = sb.isExam !== null ? sb.isExam : b.isExam;
  return (
    a.subject === b.subject &&
    a.teacher === b.teacher &&
    a.room === b.room &&
    (a.color || '') === (b.color || '') &&
    (a.note || '') === (b.note || '') &&
    (sa.homeworkId || '') === (sb.homeworkId || '') &&
    Boolean(examA) === Boolean(examB) &&
    sa.status === sb.status &&
    (sa.subTeacher || '') === (sb.subTeacher || '') &&
    (sa.subRoom || '') === (sb.subRoom || '')
  );
}

export function parseNumericGrade(raw: string): number | null {
  const cleaned = String(raw || '').trim().replace(',', '.');
  if (!cleaned) return null;
  const plusMinus = cleaned.match(/^([1-6])([+-])$/);
  if (plusMinus) {
    const base = Number(plusMinus[1]);
    return plusMinus[2] === '+' ? Math.max(1, base - 0.3) : Math.min(6, base + 0.3);
  }
  const num = Number(cleaned);
  if (!Number.isNaN(num) && Number.isFinite(num)) {
    return num;
  }
  return null;
}

export function formatDateDE(raw: string): string {
  if (!raw) return '—';
  const d = new Date(raw.includes('T') ? raw : `${raw}T12:00:00`);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateTimeDE(raw: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[";\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
