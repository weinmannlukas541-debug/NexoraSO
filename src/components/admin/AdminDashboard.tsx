import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Calendar,
  Users,
  BarChart3,
  BookMarked,
  AlertTriangle,
  CalendarDays,
} from 'lucide-react';
import type { NexoraData, PageId, Session } from '../../types/nexora';
import { downloadCsv, formatDateDE, parseNumericGrade } from '../../utils/format';

interface AdminDashboardProps {
  data: NexoraData;
  session: Session;
  mode: 'dashboard' | 'analytics';
  onNavigate: (page: PageId) => void;
}

export function AdminDashboard({ data, session, mode, onNavigate }: AdminDashboardProps) {
  const isAdmin = session.type === 'admin';
  const [schoolFilter, setSchoolFilter] = useState<string>(
    isAdmin ? '' : session.schoolId || ''
  );
  const [classFilter, setClassFilter] = useState<string>('');
  const [timeframeDays, setTimeframeDays] = useState<number>(0); // 0 = all

  const effectiveSchoolId = isAdmin ? schoolFilter : session.schoolId || '';

  const scopedSchools = useMemo(
    () =>
      data.schools.filter((s) =>
        isAdmin ? (!effectiveSchoolId || s.id === effectiveSchoolId) : s.id === session.schoolId
      ),
    [data.schools, effectiveSchoolId, isAdmin, session.schoolId]
  );

  const scopedClasses = useMemo(
    () =>
      scopedSchools.flatMap((s) =>
        s.classes
          .filter((c) => !classFilter || c.id === classFilter)
          .map((c) => ({ ...c, schoolName: s.name }))
      ),
    [classFilter, scopedSchools]
  );

  const scopedClassIds = useMemo(
    () => new Set(scopedClasses.map((c) => c.id)),
    [scopedClasses]
  );

  const scopedSchoolIds = useMemo(
    () => new Set(scopedSchools.map((s) => s.id)),
    [scopedSchools]
  );

  const cutoffDateStr = useMemo(() => {
    if (!timeframeDays) return '';
    const d = new Date();
    d.setDate(d.getDate() - timeframeDays);
    return d.toISOString().slice(0, 10);
  }, [timeframeDays]);

  const scopedAttendance = useMemo(
    () =>
      data.attendance.filter((a) => {
        if (!scopedSchoolIds.has(a.schoolId)) return false;
        if (classFilter && a.classId !== classFilter) return false;
        if (cutoffDateStr && a.date < cutoffDateStr) return false;
        return true;
      }),
    [classFilter, cutoffDateStr, data.attendance, scopedSchoolIds]
  );

  const scopedGrades = useMemo(
    () =>
      data.grades.filter(
        (g) => scopedSchoolIds.has(g.schoolId) && (!classFilter || g.classId === classFilter)
      ),
    [classFilter, data.grades, scopedSchoolIds]
  );

  const scopedEntries = useMemo(
    () =>
      data.classbookEntries.filter((e) => {
        if (!scopedSchoolIds.has(e.schoolId)) return false;
        if (classFilter && e.classId !== classFilter) return false;
        if (cutoffDateStr && e.date < cutoffDateStr) return false;
        return true;
      }),
    [classFilter, cutoffDateStr, data.classbookEntries, scopedSchoolIds]
  );

  const scopedLessons = useMemo(
    () =>
      scopedSchools.flatMap((s) =>
        s.lessons.filter((l) => !classFilter || l.classId === classFilter)
      ),
    [classFilter, scopedSchools]
  );

  const scopedLessonIds = useMemo(() => new Set(scopedLessons.map((l) => l.id)), [scopedLessons]);

  const scopedOverrides = useMemo(
    () => data.weekOverrides.filter((o) => scopedLessonIds.has(o.lessonId)),
    [data.weekOverrides, scopedLessonIds]
  );

  const scopedTeachers = useMemo(
    () => data.teachers.filter((t) => scopedSchoolIds.has(t.schoolId)),
    [data.teachers, scopedSchoolIds]
  );

  const scopedStudents = useMemo(
    () =>
      data.students.filter(
        (st) => scopedSchoolIds.has(st.schoolId) && (!classFilter || st.classId === classFilter)
      ),
    [classFilter, data.students, scopedSchoolIds]
  );

  const scopedEvents = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return data.calendar
      .filter((e) => scopedSchoolIds.has(e.schoolId) && (!e.date || e.date >= today))
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }, [data.calendar, scopedSchoolIds]);

  const openProblems = useMemo(
    () =>
      data.problemReports.filter(
        (r) =>
          (isAdmin || !r.schoolId || scopedSchoolIds.has(r.schoolId)) &&
          r.status.toLowerCase() !== 'gelöst'
      ),
    [data.problemReports, isAdmin, scopedSchoolIds]
  );

  // Analytics computations
  const attendanceStats = useMemo(() => {
    const total = scopedAttendance.length;
    const present = scopedAttendance.filter((a) => a.status === 'present').length;
    const excused = scopedAttendance.filter((a) => a.status === 'excused').length;
    const unexcused = scopedAttendance.filter((a) => a.status === 'unexcused').length;
    const lateRows = scopedAttendance.filter((a) => a.status === 'late');
    const late = lateRows.length;
    const avgLateMin =
      late > 0
        ? Math.round(lateRows.reduce((acc, r) => acc + (Number(r.lateMinutes) || 0), 0) / late)
        : 0;
    const rate = total > 0 ? Math.round(((present + late) / total) * 1000) / 10 : null;
    return { total, present, excused, unexcused, late, avgLateMin, rate };
  }, [scopedAttendance]);

  const dailyAbsenceTrend = useMemo(() => {
    const map = new Map<
      string,
      { date: string; excused: number; unexcused: number; late: number; present: number }
    >();
    scopedAttendance.forEach((a) => {
      if (!a.date) return;
      const cur = map.get(a.date) || {
        date: a.date,
        excused: 0,
        unexcused: 0,
        late: 0,
        present: 0,
      };
      if (a.status === 'excused') cur.excused++;
      else if (a.status === 'unexcused') cur.unexcused++;
      else if (a.status === 'late') cur.late++;
      else cur.present++;
      map.set(a.date, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12);
  }, [scopedAttendance]);

  const classAbsenceBreakdown = useMemo(() => {
    return scopedClasses
      .map((c) => {
        const rows = scopedAttendance.filter((a) => a.classId === c.id);
        const absences = rows.filter(
          (a) => a.status === 'excused' || a.status === 'unexcused'
        ).length;
        const late = rows.filter((a) => a.status === 'late').length;
        const studentsCount = data.students.filter((st) => st.classId === c.id).length;
        return {
          id: c.id,
          name: c.name,
          schoolName: c.schoolName,
          studentsCount,
          totalRecords: rows.length,
          absences,
          late,
          absenceRate: rows.length > 0 ? Math.round((absences / rows.length) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.absences - a.absences || b.late - a.late)
      .slice(0, 8);
  }, [data.students, scopedAttendance, scopedClasses]);

  const teacherWorkload = useMemo(() => {
    const map = new Map<string, number>();
    scopedLessons.forEach((l) => {
      const key = (l.teacher || '').trim() || 'Nicht zugewiesen';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([teacher, count]) => ({ teacher, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [scopedLessons]);

  const overrideStats = useMemo(() => {
    const cancelled = scopedOverrides.filter((o) => o.status === 'cancelled').length;
    const substitution = scopedOverrides.filter((o) => o.status === 'substitution').length;
    const exams = scopedOverrides.filter((o) => o.isExam === true).length;
    return { cancelled, substitution, exams, totalOverrides: scopedOverrides.length };
  }, [scopedOverrides]);

  const subjectGradeStats = useMemo(() => {
    const map = new Map<string, { subject: string; count: number; sum: number; numericCount: number }>();
    scopedGrades.forEach((g) => {
      const sub = (g.subject || 'Sonstiges').trim();
      const cur = map.get(sub) || { subject: sub, count: 0, sum: 0, numericCount: 0 };
      cur.count++;
      const n = parseNumericGrade(g.gradeValue);
      if (n !== null) {
        cur.sum += n;
        cur.numericCount++;
      }
      map.set(sub, cur);
    });
    return Array.from(map.values())
      .map((s) => ({
        ...s,
        avg: s.numericCount > 0 ? (s.sum / s.numericCount).toFixed(2) : '—',
      }))
      .sort((a, b) => b.count - a.count);
  }, [scopedGrades]);

  const entryStats = useMemo(() => {
    const incident = scopedEntries.filter((e) => e.entryType === 'incident').length;
    const positive = scopedEntries.filter((e) => e.entryType === 'positive').length;
    const note = scopedEntries.filter((e) => e.entryType === 'note').length;
    return { incident, positive, note, total: scopedEntries.length };
  }, [scopedEntries]);

  function exportAnalyticsReport() {
    downloadCsv(
      `nexora_analyse_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Schule',
        'Klasse',
        'Schüleranzahl',
        'Erfasste Stunden',
        'Fehlzeiten (entsch./unentsch.)',
        'Verspätungen',
        'Fehlzeitenquote (%)',
      ],
      classAbsenceBreakdown.map((r) => [
        r.schoolName,
        r.name,
        r.studentsCount,
        r.totalRecords,
        r.absences,
        r.late,
        r.absenceRate,
      ])
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {mode === 'analytics'
              ? 'Erweiterte Analysetools'
              : isAdmin
                ? 'Administrator-Übersicht'
                : `Schulübersicht · ${scopedSchools[0]?.name || ''}`}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {mode === 'analytics'
              ? 'Echtzeit-Auswertungen zu Anwesenheit, Stundenplanänderungen, Noten und Klassenbuch.'
              : 'Zentrale Kennzahlen und direkter Zugriff auf alle Verwaltungsbereiche.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && data.schools.length > 0 && (
            <select
              aria-label="Schule filtern"
              value={schoolFilter}
              onChange={(e) => {
                setSchoolFilter(e.target.value);
                setClassFilter('');
              }}
              className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
            >
              <option value="">Alle Schulen ({data.schools.length})</option>
              {data.schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {mode === 'analytics' && (
            <>
              <select
                aria-label="Klasse filtern"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
              >
                <option value="">Alle Klassen</option>
                {scopedSchools.flatMap((s) =>
                  s.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isAdmin ? `${s.name} · ${c.name}` : `Klasse ${c.name}`}
                    </option>
                  ))
                )}
              </select>
              <select
                aria-label="Zeitraum filtern"
                value={timeframeDays}
                onChange={(e) => setTimeframeDays(Number(e.target.value))}
                className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
              >
                <option value={0}>Gesamter Zeitraum</option>
                <option value={7}>Letzte 7 Tage</option>
                <option value={30}>Letzte 30 Tage</option>
              </select>
              <button
                type="button"
                onClick={exportAnalyticsReport}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium inline-flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isAdmin && !effectiveSchoolId ? 'Schulen & Klassen' : 'Klassen & Schüler'}
          </div>
          <div className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {isAdmin && !effectiveSchoolId ? scopedSchools.length : scopedClasses.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {isAdmin && !effectiveSchoolId
              ? `${scopedClasses.length} Klassen · ${scopedStudents.length} Schüler`
              : `${scopedStudents.length} eingetragene Schüler`}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Lehrkräfte & Wochenstunden
          </div>
          <div className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {scopedTeachers.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {scopedLessons.length} geplante Stunden
          </div>
        </div>

        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Anwesenheitsquote
          </div>
          <div className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {attendanceStats.rate !== null ? `${attendanceStats.rate}%` : '—'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {attendanceStats.total} erfasste Datensätze
          </div>
        </div>

        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Vertretungen & Offene Meldungen
          </div>
          <div className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {overrideStats.substitution + overrideStats.cancelled}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {openProblems.length} offene Problemberichte
          </div>
        </div>
      </div>

      {mode === 'dashboard' ? (
        <>
          {/* Quick Workflows */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927] hover:border-blue-500/60 text-left transition-colors group"
            >
              <BarChart3 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div className="font-semibold text-sm text-slate-900 dark:text-white mt-3 flex items-center justify-between">
                <span>Analysetools</span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Fehlzeiten, Noten & Trends
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927] hover:border-blue-500/60 text-left transition-colors group"
            >
              <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <div className="font-semibold text-sm text-slate-900 dark:text-white mt-3 flex items-center justify-between">
                <span>Benutzerverwaltung</span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Schüler, Klassen & Lehrer
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927] hover:border-blue-500/60 text-left transition-colors group"
            >
              <Calendar className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <div className="font-semibold text-sm text-slate-900 dark:text-white mt-3 flex items-center justify-between">
                <span>Stundenplan</span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Vertretung & Klassenarbeiten
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('classbook')}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927] hover:border-blue-500/60 text-left transition-colors group"
            >
              <BookMarked className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <div className="font-semibold text-sm text-slate-900 dark:text-white mt-3 flex items-center justify-between">
                <span>Klassenbuch</span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Anwesenheit & Einträge
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch">
            {/* Schools / Classes Table */}
            <div className="lg:col-span-3 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {isAdmin ? 'Schulen im System' : 'Klassen deiner Schule'}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate(isAdmin ? 'schools' : 'users')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Verwalten
                </button>
              </div>
              <div className="overflow-x-auto flex-1">
                {isAdmin ? (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                        <th className="py-2.5 pr-3">Schule</th>
                        <th className="py-2.5 px-3 text-right">Klassen</th>
                        <th className="py-2.5 px-3 text-right">Schüler</th>
                        <th className="py-2.5 px-3 text-right">Lehrer</th>
                        <th className="py-2.5 pl-3 text-right">Stunden</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                      {scopedSchools.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {s.name}
                            </div>
                            <div className="text-xs text-slate-500">{s.city || '—'}</div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {s.classes.length}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {data.students.filter((st) => st.schoolId === s.id).length}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {data.teachers.filter((t) => t.schoolId === s.id).length}
                          </td>
                          <td className="py-3 pl-3 text-right tabular-nums">
                            {s.lessons.length}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                        <th className="py-2.5 pr-3">Klasse</th>
                        <th className="py-2.5 px-3 text-right">Schüler</th>
                        <th className="py-2.5 px-3 text-right">Stunden</th>
                        <th className="py-2.5 pl-3 text-right">Fehlzeiten</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                      {scopedClasses.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-white">
                            {c.name}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {data.students.filter((st) => st.classId === c.id).length}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {scopedLessons.filter((l) => l.classId === c.id).length}
                          </td>
                          <td className="py-3 pl-3 text-right tabular-nums">
                            {
                              scopedAttendance.filter(
                                (a) => a.classId === c.id && a.status !== 'present'
                              ).length
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Upcoming events & open reports */}
            <div className="lg:col-span-2 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-blue-500" />
                    Nächste Veranstaltungen
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('calendar')}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Alle
                  </button>
                </div>
                {scopedEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Keine anstehenden Schulveranstaltungen.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {scopedEvents.slice(0, 4).map((ev) => (
                      <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {ev.title}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {formatDateDE(ev.date)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {isAdmin && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      Offene Problemmeldungen
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('reported_problems')}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Prüfen
                    </button>
                  </div>
                  {openProblems.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Aktuell keine offenen Meldungen.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {openProblems.slice(0, 3).map((r) => (
                        <div key={r.id} className="text-xs">
                          <div className="font-medium text-slate-900 dark:text-white truncate">
                            {r.title}
                          </div>
                          <div className="text-slate-500 truncate">
                            {r.reporterType}
                            {r.reporterName ? ` · ${r.reporterName}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* ADVANCED ANALYTICS SUITE */
        <div className="space-y-6">
          {/* 1. Attendance & Tardiness Analytics */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Anwesenheits- & Fehlzeitentrend
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Verteilung über die letzten erfassten Unterrichtstage
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                    Unentschuldigt
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                    Entschuldigt
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                    Verspätet
                  </span>
                </div>
              </div>

              {dailyAbsenceTrend.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-sm text-slate-500">
                  Noch keine Anwesenheitsdaten für diesen Filter erfasst.
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Responsive SVG Bar Chart */}
                  <div className="w-full overflow-x-auto">
                    <div className="min-w-[420px] h-48 flex items-end gap-2 pt-4 pb-2 border-b border-slate-200 dark:border-slate-800">
                      {(() => {
                        const maxDay = Math.max(
                          1,
                          ...dailyAbsenceTrend.map((d) => d.unexcused + d.excused + d.late)
                        );
                        return dailyAbsenceTrend.map((d) => {
                          const totalIssues = d.unexcused + d.excused + d.late;
                          const heightPct = Math.round((totalIssues / maxDay) * 100);
                          return (
                            <div
                              key={d.date}
                              className="flex-1 flex flex-col items-center justify-end h-full group"
                              title={`${formatDateDE(d.date)}: ${d.unexcused} unentschuldigt, ${d.excused} entschuldigt, ${d.late} verspätet`}
                            >
                              <span className="text-[11px] font-mono tabular-nums text-slate-500 mb-1">
                                {totalIssues}
                              </span>
                              <div
                                className="w-full max-w-[28px] rounded-t-md overflow-hidden flex flex-col-reverse bg-slate-100 dark:bg-slate-800/40"
                                style={{ height: `${Math.max(4, heightPct * 0.78)}%` }}
                              >
                                {d.unexcused > 0 && (
                                  <div
                                    className="bg-rose-500 w-full"
                                    style={{ height: `${(d.unexcused / totalIssues) * 100}%` }}
                                  />
                                )}
                                {d.excused > 0 && (
                                  <div
                                    className="bg-amber-500 w-full"
                                    style={{ height: `${(d.excused / totalIssues) * 100}%` }}
                                  />
                                )}
                                {d.late > 0 && (
                                  <div
                                    className="bg-emerald-500 w-full"
                                    style={{ height: `${(d.late / totalIssues) * 100}%` }}
                                  />
                                )}
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 mt-2 truncate max-w-full">
                                {d.date.slice(5)}
                              </span>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  {/* Summary metrics row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <div className="text-xs text-slate-500">Anwesend</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {attendanceStats.present}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Entschuldigt</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {attendanceStats.excused}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Unentschuldigt</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                        {attendanceStats.unexcused}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Ø Verspätung</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {attendanceStats.late > 0 ? `${attendanceStats.avgLateMin} Min.` : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Class Absence Ranking */}
            <div className="lg:col-span-2 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-1">
                Fehlzeiten nach Klasse
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Klassen mit den meisten Abwesenheiten und Verspätungen
              </p>
              {classAbsenceBreakdown.length === 0 ? (
                <p className="text-sm text-slate-500">Keine Klassen vorhanden.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {classAbsenceBreakdown.map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          Klasse {c.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {isAdmin ? `${c.schoolName} · ` : ''}
                          {c.studentsCount} Schüler
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {c.absences} Fehlt. · {c.late} Versp.
                        </div>
                        <div className="text-xs text-slate-500">{c.absenceRate}% Quote</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 2. Teacher Workload & Timetable Overrides */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-1">
                Unterrichtsauslastung nach Lehrkraft
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Wöchentliche Stundenverteilung laut Stundenplan
              </p>
              {teacherWorkload.length === 0 ? (
                <p className="text-sm text-slate-500">Noch keine Stunden im Plan hinterlegt.</p>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const maxCount = Math.max(1, ...teacherWorkload.map((t) => t.count));
                    return teacherWorkload.map((item) => (
                      <div key={item.teacher} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                            {item.teacher}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {item.count} Std.
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${(item.count / maxCount) * 100}%` }}
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-1">
                  Stundenplan-Änderungen & Klassenbuch
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Überblick über Vertretungen, Ausfälle, Arbeiten und dokumentierte Einträge
                </p>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500">Vertretungen</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                      {overrideStats.substitution}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500">Entfall</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
                      {overrideStats.cancelled}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500">Klassenarbeiten</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                      {overrideStats.exams}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-500 mb-3">
                  Klassenbucheinträge ({entryStats.total})
                </div>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-rose-600 dark:text-rose-400 font-semibold font-mono tabular-nums">
                      {entryStats.incident}
                    </span>{' '}
                    <span className="text-xs text-slate-500">Vorfälle</span>
                  </div>
                  <div>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-mono tabular-nums">
                      {entryStats.positive}
                    </span>{' '}
                    <span className="text-xs text-slate-500">Positiv</span>
                  </div>
                  <div>
                    <span className="text-amber-600 dark:text-amber-400 font-semibold font-mono tabular-nums">
                      {entryStats.note}
                    </span>{' '}
                    <span className="text-xs text-slate-500">Notizen</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Grades by Subject */}
          <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-1">
              Notenverteilung nach Fach
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Anzahl erfasster Leistungsnachweise und rechnerischer Durchschnitt je Fach
            </p>
            {subjectGradeStats.length === 0 ? (
              <p className="text-sm text-slate-500">Noch keine Noten eingetragen.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-4">Fach</th>
                      <th className="py-2.5 px-4 text-right">Anzahl Noten</th>
                      <th className="py-2.5 pl-4 text-right">Ø Wert</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                    {subjectGradeStats.map((s) => (
                      <tr key={s.subject}>
                        <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                          {s.subject}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{s.count}</td>
                        <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                          {s.avg}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
