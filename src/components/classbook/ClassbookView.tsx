import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  BookMarked,
  GraduationCap,
  Edit2,
  Trash2,
  Download,
  Check,
} from 'lucide-react';
import type {
  AttendanceRecord,
  ClassbookEntry,
  GradeRecord,
  NexoraData,
  Session,
} from '../../types/nexora';
import { TIMES, downloadCsv, formatDateDE, getSchoolSubjects } from '../../utils/format';
import { supabaseApi } from '../../services/supabase';
import { ConfirmDialog, Modal } from '../ui/Modal';

interface ClassbookViewProps {
  data: NexoraData;
  session: Session;
  onReload: () => Promise<void>;
  onNotify: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

type ClassbookTab = 'attendance' | 'entries' | 'grades';

export function ClassbookView({ data, session, onReload, onNotify }: ClassbookViewProps) {
  const [activeTab, setActiveTab] = useState<ClassbookTab>('attendance');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedTimeIndex, setSelectedTimeIndex] = useState(1);

  const availableClasses = useMemo(() => {
    if (session.type === 'admin') {
      return data.schools.flatMap((s) =>
        s.classes.map((c) => ({ ...c, schoolName: s.name }))
      );
    }
    const s = data.schools.find((x) => x.id === session.schoolId);
    return (s?.classes || []).map((c) => ({ ...c, schoolName: s?.name || '' }));
  }, [data.schools, session.schoolId, session.type]);

  const [selectedClassId, setSelectedClassId] = useState<string>(availableClasses[0]?.id || '');

  useEffect(() => {
    if (!availableClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(availableClasses[0]?.id || '');
    }
  }, [availableClasses, selectedClassId]);

  const selectedClass = availableClasses.find((c) => c.id === selectedClassId);
  const classStudents = useMemo(
    () =>
      data.students
        .filter(
          (st) =>
            st.classId === selectedClassId &&
            (session.type === 'admin' || st.schoolId === session.schoolId)
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'de')),
    [data.students, selectedClassId, session.schoolId, session.type]
  );

  // Local attendance draft state keyed by student name
  const [draftAttendance, setDraftAttendance] = useState<
    Record<string, { status: string; lateMinutes: string }>
  >({});
  const [savingAttendance, setSavingAttendance] = useState(false);

  useEffect(() => {
    const map: Record<string, { status: string; lateMinutes: string }> = {};
    const existingForDate = data.attendance.filter(
      (a) =>
        a.classId === selectedClassId &&
        a.date === selectedDate &&
        Number(a.timeIndex) === selectedTimeIndex
    );
    const fallbackDate = data.attendance.filter(
      (a) => a.classId === selectedClassId && a.date === selectedDate
    );

    classStudents.forEach((st) => {
      const match =
        existingForDate.find((a) => a.studentName === st.name) ||
        fallbackDate.find((a) => a.studentName === st.name);
      map[st.name] = {
        status: match?.status || 'present',
        lateMinutes: match?.lateMinutes ? String(match.lateMinutes) : '',
      };
    });
    setDraftAttendance(map);
  }, [classStudents, data.attendance, selectedClassId, selectedDate, selectedTimeIndex]);

  // Entry form state
  const [entryStudentId, setEntryStudentId] = useState('');
  const [entryType, setEntryType] = useState<'incident' | 'positive' | 'note'>('incident');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);

  // Edit entry modal
  const [editingEntry, setEditingEntry] = useState<ClassbookEntry | null>(null);
  const [editEntryType, setEditEntryType] = useState<'incident' | 'positive' | 'note'>('incident');
  const [editEntryTitle, setEditEntryTitle] = useState('');
  const [editEntryDescription, setEditEntryDescription] = useState('');

  // Grade form state
  const [gradeStudent, setGradeStudent] = useState('');
  const [gradeSubject, setGradeSubject] = useState('');
  const [gradeType, setGradeType] = useState('Leistungsnachweis');
  const [gradeValue, setGradeValue] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  // Edit attendance modal
  const [editingAtt, setEditingAtt] = useState<AttendanceRecord | null>(null);
  const [editAttDate, setEditAttDate] = useState('');
  const [editAttTime, setEditAttTime] = useState(1);
  const [editAttStatus, setEditAttStatus] = useState('unexcused');
  const [editAttMinutes, setEditAttMinutes] = useState('');

  // Confirm delete state
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'entry'; item: ClassbookEntry }
    | { kind: 'grade'; item: GradeRecord }
    | { kind: 'attendance'; item: AttendanceRecord }
    | null
  >(null);

  function canManageSchoolRecords(schoolId: string): boolean {
    if (session.type === 'admin') return true;
    return session.type === 'director' && session.schoolId === schoolId;
  }

  function markAllPresent() {
    const next: Record<string, { status: string; lateMinutes: string }> = {};
    classStudents.forEach((st) => {
      next[st.name] = { status: 'present', lateMinutes: '' };
    });
    setDraftAttendance(next);
  }

  async function handleSaveAttendance() {
    if (!selectedClassId || !selectedClass || classStudents.length === 0) {
      onNotify('Keine Schüler zum Speichern vorhanden.', 'error');
      return;
    }
    setSavingAttendance(true);
    try {
      for (const st of classStudents) {
        const draft = draftAttendance[st.name] || { status: 'present', lateMinutes: '' };
        const lateMin = draft.status === 'late' ? Number(draft.lateMinutes || 0) : 0;
        if (
          draft.status === 'late' &&
          (!Number.isInteger(lateMin) || lateMin < 1 || lateMin > 600)
        ) {
          throw new Error(
            `Bitte für ${st.name} eine Verspätung von 1 bis 600 Minuten eintragen.`
          );
        }

        const payload = {
          school_id: selectedClass.schoolId,
          class_id: selectedClassId,
          student_name: st.name,
          date: selectedDate,
          time_index: selectedTimeIndex,
          status: draft.status,
          late_minutes: lateMin,
        };

        const qs = `attendance?select=id&school_id=eq.${encodeURIComponent(
          selectedClass.schoolId
        )}&class_id=eq.${encodeURIComponent(selectedClassId)}&student_name=eq.${encodeURIComponent(
          st.name
        )}&date=eq.${encodeURIComponent(selectedDate)}&time_index=eq.${selectedTimeIndex}&limit=1`;
        const existing = await supabaseApi<{ id: string }[]>(qs, {}, session.accessToken);
        if (existing.length > 0) {
          await supabaseApi(
            `attendance?id=eq.${encodeURIComponent(existing[0].id)}`,
            { method: 'PATCH', body: JSON.stringify(payload) },
            session.accessToken
          );
        } else {
          await supabaseApi(
            'attendance',
            { method: 'POST', body: JSON.stringify(payload) },
            session.accessToken
          );
        }
      }
      await onReload();
      onNotify('Anwesenheit gespeichert.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Speichern der Anwesenheit fehlgeschlagen.',
        'error'
      );
    } finally {
      setSavingAttendance(false);
    }
  }

  async function handleSaveClassbookEntry(e: React.FormEvent) {
    e.preventDefault();
    const student = data.students.find((st) => st.id === entryStudentId);
    if (!student || !entryTitle.trim() || !entryDescription.trim()) {
      onNotify('Bitte Schüler, Titel und Beschreibung ausfüllen.', 'error');
      return;
    }
    setSavingEntry(true);
    try {
      const teacher = data.teachers.find((t) => t.id === session.teacherId);
      const author =
        session.type === 'admin'
          ? 'Administrator'
          : session.type === 'director'
            ? `Schuldirektor · ${session.name || ''}`
            : teacher?.name || session.teacherName || 'Lehrkraft';

      const payload = {
        school_id: student.schoolId,
        class_id: student.classId,
        student_name: student.name,
        entry_type: entryType,
        title: entryTitle.trim(),
        description: entryDescription.trim(),
        entry_date: selectedDate,
        author,
      };
      const saved = await supabaseApi<{ id: string }[]>(
        'classbook_entries',
        { method: 'POST', body: JSON.stringify(payload) },
        session.accessToken
      );
      if (!Array.isArray(saved) || !saved[0]?.id) {
        throw new Error('Supabase hat keinen Datensatz zurückgegeben.');
      }
      await onReload();
      setEntryTitle('');
      setEntryDescription('');
      onNotify('Klassenbucheintrag gespeichert.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Speichern des Eintrags fehlgeschlagen.',
        'error'
      );
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleUpdateEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEntry || !editEntryTitle.trim() || !editEntryDescription.trim()) return;
    setSavingEntry(true);
    try {
      await supabaseApi(
        `classbook_entries?id=eq.${encodeURIComponent(editingEntry.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            title: editEntryTitle.trim(),
            description: editEntryDescription.trim(),
            entry_type: editEntryType,
          }),
        },
        session.accessToken
      );
      await onReload();
      setEditingEntry(null);
      onNotify('Eintrag aktualisiert.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Aktualisieren fehlgeschlagen.', 'error');
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleSaveGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClass || !gradeStudent.trim() || !gradeSubject.trim() || !gradeValue.trim()) {
      onNotify('Bitte Schüler, Fach und Note ausfüllen.', 'error');
      return;
    }
    setSavingGrade(true);
    try {
      await supabaseApi(
        'grades',
        {
          method: 'POST',
          body: JSON.stringify({
            school_id: selectedClass.schoolId,
            class_id: selectedClass.id,
            student_name: gradeStudent.trim(),
            subject: gradeSubject.trim(),
            grade_type: gradeType.trim() || 'Leistungsnachweis',
            grade_value: gradeValue.trim(),
          }),
        },
        session.accessToken
      );
      await onReload();
      setGradeStudent('');
      setGradeValue('');
      onNotify('Note gespeichert.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Fehler beim Speichern der Note.', 'error');
    } finally {
      setSavingGrade(false);
    }
  }

  async function handleUpdateAttendance(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAtt) return;
    const min = editAttStatus === 'late' ? Number(editAttMinutes || 0) : 0;
    if (editAttStatus === 'late' && (!Number.isInteger(min) || min < 1 || min > 600)) {
      onNotify('Bitte 1 bis 600 Minuten Verspätung eintragen.', 'error');
      return;
    }
    setSavingAttendance(true);
    try {
      await supabaseApi(
        `attendance?id=eq.${encodeURIComponent(editingAtt.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            date: editAttDate,
            time_index: editAttTime,
            status: editAttStatus,
            late_minutes: min,
          }),
        },
        session.accessToken
      );
      await onReload();
      setEditingAtt(null);
      onNotify('Anwesenheitsdatensatz aktualisiert.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Aktualisieren fehlgeschlagen.', 'error');
    } finally {
      setSavingAttendance(false);
    }
  }

  async function handleExecuteDelete() {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.kind === 'entry') {
        await supabaseApi(
          `classbook_entries?id=eq.${encodeURIComponent(confirmDelete.item.id)}`,
          { method: 'DELETE' },
          session.accessToken
        );
      } else if (confirmDelete.kind === 'grade') {
        await supabaseApi(
          `grades?id=eq.${encodeURIComponent(confirmDelete.item.id)}`,
          { method: 'DELETE' },
          session.accessToken
        );
      } else {
        await supabaseApi(
          `attendance?id=eq.${encodeURIComponent(confirmDelete.item.id)}`,
          { method: 'DELETE' },
          session.accessToken
        );
      }
      await onReload();
      setConfirmDelete(null);
      onNotify('Eintrag gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  const classEntries = useMemo(
    () =>
      data.classbookEntries.filter(
        (e) =>
          (!selectedClassId || e.classId === selectedClassId) &&
          (session.type === 'admin' || e.schoolId === session.schoolId)
      ),
    [data.classbookEntries, selectedClassId, session.schoolId, session.type]
  );

  const classGrades = useMemo(
    () =>
      data.grades.filter(
        (g) =>
          (!selectedClassId || g.classId === selectedClassId) &&
          (session.type === 'admin' || g.schoolId === session.schoolId)
      ),
    [data.grades, selectedClassId, session.schoolId, session.type]
  );

  const savedAbsences = useMemo(
    () =>
      data.attendance
        .filter(
          (a) =>
            a.status !== 'present' &&
            (!selectedClassId || a.classId === selectedClassId) &&
            (session.type === 'admin' || a.schoolId === session.schoolId)
        )
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [data.attendance, selectedClassId, session.schoolId, session.type]
  );

  const schoolSubjects = useMemo(
    () => getSchoolSubjects(data.schools, selectedClass?.schoolId),
    [data.schools, selectedClass?.schoolId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Digitales Klassenbuch
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Anwesenheit, Klassenbucheinträge und Leistungsnachweise dokumentieren.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Klasse auswählen"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
          >
            {availableClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {session.type === 'admin' ? `${c.schoolName} · ${c.name}` : `Klasse ${c.name}`}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Datum auswählen"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
          />
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-xl w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
            activeTab === 'attendance'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          Anwesenheit
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('entries')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
            activeTab === 'entries'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BookMarked className="w-4 h-4" />
          Einträge ({classEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('grades')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
            activeTab === 'grades'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          Noten ({classGrades.length})
        </button>
      </div>

      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Anwesenheitsliste · {formatDateDE(selectedDate)}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Unterrichtsstunde wählen und Status je Schüler erfassen.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Unterrichtsstunde"
                  value={selectedTimeIndex}
                  onChange={(e) => setSelectedTimeIndex(Number(e.target.value))}
                  className="min-h-[40px] px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
                >
                  {TIMES.map((t, idx) => (
                    <option key={t} value={idx + 1}>
                      {idx + 1}. Stunde · {t}
                    </option>
                  ))}
                </select>
                {classStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllPresent}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Alle anwesend
                  </button>
                )}
              </div>
            </div>

            {classStudents.length === 0 ? (
              <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
                Keine Schüler in dieser Klasse hinterlegt. Füge Schüler in der Benutzerverwaltung hinzu.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                        <th className="py-3 pr-4">Schüler</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 pl-3">Verspätung (Min.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                      {classStudents.map((st) => {
                        const row = draftAttendance[st.name] || {
                          status: 'present',
                          lateMinutes: '',
                        };
                        return (
                          <tr key={st.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                            <td className="py-3 pr-4 text-sm font-medium text-slate-900 dark:text-white">
                              {st.name}
                            </td>
                            <td className="py-3 px-3">
                              <select
                                value={row.status}
                                onChange={(e) =>
                                  setDraftAttendance((prev) => ({
                                    ...prev,
                                    [st.name]: { ...row, status: e.target.value },
                                  }))
                                }
                                className="min-h-[40px] px-3 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] min-w-[175px]"
                              >
                                <option value="present">Anwesend</option>
                                <option value="unexcused">Fehlend</option>
                                <option value="excused">Krank / entschuldigt</option>
                                <option value="late">Verspätet</option>
                              </select>
                            </td>
                            <td className="py-3 pl-3">
                              <input
                                type="number"
                                min={1}
                                max={600}
                                disabled={row.status !== 'late'}
                                value={row.status === 'late' ? row.lateMinutes : ''}
                                onChange={(e) =>
                                  setDraftAttendance((prev) => ({
                                    ...prev,
                                    [st.name]: { ...row, lateMinutes: e.target.value },
                                  }))
                                }
                                placeholder={row.status === 'late' ? 'z. B. 10' : '—'}
                                className="w-28 min-h-[40px] px-3 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] tabular-nums disabled:opacity-40"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveAttendance}
                    disabled={savingAttendance}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                  >
                    {savingAttendance ? 'Speichere…' : 'Anwesenheit speichern'}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Saved absences list */}
          <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Erfasste Fehlzeiten & Verspätungen
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {savedAbsences.length} Einträge für die gewählte Klasse
                </p>
              </div>
              {savedAbsences.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `fehlzeiten_${selectedClass?.name || 'klasse'}.csv`,
                      ['Datum', 'Stunde', 'Schüler', 'Status', 'Verspätung (Min.)'],
                      savedAbsences.map((a) => [
                        a.date,
                        `${a.timeIndex}. Std`,
                        a.studentName,
                        a.status,
                        a.lateMinutes || 0,
                      ])
                    )
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV Export
                </button>
              )}
            </div>

            {savedAbsences.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Keine Fehlzeiten oder Verspätungen gespeichert.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-3">Datum</th>
                      <th className="py-2.5 px-3">Schüler</th>
                      <th className="py-2.5 px-3">Status</th>
                      {canManageSchoolRecords(selectedClass?.schoolId || '') && (
                        <th className="py-2.5 pl-3 text-right">Aktionen</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                    {savedAbsences.map((a) => (
                      <tr key={a.id}>
                        <td className="py-3 pr-3 tabular-nums">
                          <div>{formatDateDE(a.date)}</div>
                          <div className="text-xs text-slate-500">
                            {a.timeIndex}. Std · {TIMES[(a.timeIndex || 1) - 1] || ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                          {a.studentName}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`font-medium ${
                              a.status === 'unexcused'
                                ? 'text-rose-600 dark:text-rose-400'
                                : a.status === 'excused'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {a.status === 'late'
                              ? `Verspätet · ${a.lateMinutes} Min.`
                              : a.status === 'excused'
                                ? 'Krank / entschuldigt'
                                : 'Fehlend'}
                          </span>
                        </td>
                        {canManageSchoolRecords(a.schoolId) && (
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAtt(a);
                                setEditAttDate(a.date);
                                setEditAttTime(a.timeIndex || 1);
                                setEditAttStatus(a.status);
                                setEditAttMinutes(a.lateMinutes ? String(a.lateMinutes) : '');
                              }}
                              aria-label="Fehlzeit bearbeiten"
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: 'attendance', item: a })}
                              aria-label="Fehlzeit löschen"
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'entries' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <form
            onSubmit={handleSaveClassbookEntry}
            className="lg:col-span-2 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Neuer Klassenbucheintrag
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schüler
              </label>
              <select
                value={entryStudentId}
                onChange={(e) => setEntryStudentId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                <option value="">Schüler auswählen…</option>
                {classStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Kategorie
              </label>
              <select
                value={entryType}
                onChange={(e) =>
                  setEntryType(e.target.value as 'incident' | 'positive' | 'note')
                }
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                <option value="incident">Vorfall / Regelverstoß</option>
                <option value="positive">Positive Beobachtung</option>
                <option value="note">Sonstige Notiz</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Titel
              </label>
              <input
                type="text"
                maxLength={180}
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                placeholder="z. B. Hilfsbereites Verhalten"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Beschreibung
              </label>
              <textarea
                rows={3}
                maxLength={5000}
                value={entryDescription}
                onChange={(e) => setEntryDescription(e.target.value)}
                placeholder="Sachliche Dokumentation…"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
            <button
              type="submit"
              disabled={savingEntry}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingEntry ? 'Speichere…' : 'Eintrag speichern'}
            </button>
          </form>

          <div className="lg:col-span-3 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Dokumentierte Einträge
            </h2>
            {data.classbookLoadError && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-600 dark:text-rose-300">
                Fehler beim Laden der Klassenbucheinträge: {data.classbookLoadError}
              </div>
            )}
            {classEntries.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Noch keine Einträge für diese Klasse vorhanden.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {classEntries.map((entry) => {
                  const typeLabel =
                    entry.entryType === 'incident'
                      ? 'Vorfall'
                      : entry.entryType === 'positive'
                        ? 'Positiv'
                        : 'Notiz';
                  const typeColor =
                    entry.entryType === 'incident'
                      ? 'text-rose-600 dark:text-rose-400'
                      : entry.entryType === 'positive'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400';

                  return (
                    <article key={entry.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                            {entry.studentName} · {entry.title}
                          </h3>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                            <span className={`font-semibold ${typeColor}`}>{typeLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatDateDE(entry.date)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{entry.author || 'Lehrkraft'}</span>
                          </div>
                        </div>
                        {canManageSchoolRecords(entry.schoolId) && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEntry(entry);
                                setEditEntryType(
                                  (entry.entryType as 'incident' | 'positive' | 'note') || 'note'
                                );
                                setEditEntryTitle(entry.title);
                                setEditEntryDescription(entry.description);
                              }}
                              aria-label="Eintrag bearbeiten"
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: 'entry', item: entry })}
                              aria-label="Eintrag löschen"
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 whitespace-pre-wrap leading-relaxed">
                        {entry.description}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'grades' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <form
            onSubmit={handleSaveGrade}
            className="lg:col-span-2 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Note eintragen
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schülername
              </label>
              <input
                type="text"
                list="cb-students-datalist"
                value={gradeStudent}
                onChange={(e) => setGradeStudent(e.target.value)}
                placeholder="Name auswählen oder eingeben"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
              <datalist id="cb-students-datalist">
                {classStudents.map((st) => (
                  <option key={st.id} value={st.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Fach
              </label>
              <input
                type="text"
                list="cb-subjects-datalist"
                value={gradeSubject}
                onChange={(e) => setGradeSubject(e.target.value)}
                placeholder="z. B. Mathematik"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
              <datalist id="cb-subjects-datalist">
                {schoolSubjects.map((sub) => (
                  <option key={sub} value={sub} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Art
                </label>
                <select
                  value={gradeType}
                  onChange={(e) => setGradeType(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
                >
                  <option value="Leistungsnachweis">Leistungsnachweis</option>
                  <option value="Klassenarbeit">Klassenarbeit</option>
                  <option value="Kurztest">Kurztest</option>
                  <option value="Mündlich">Mündlich</option>
                  <option value="Referat / Projekt">Referat / Projekt</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Note / Punkte
                </label>
                <input
                  type="text"
                  value={gradeValue}
                  onChange={(e) => setGradeValue(e.target.value)}
                  placeholder="z. B. 2+ oder 13"
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] font-mono tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingGrade}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingGrade ? 'Speichere…' : 'Note speichern'}
            </button>
          </form>

          <div className="lg:col-span-3 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Eingetragene Noten
              </h2>
              {classGrades.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `noten_${selectedClass?.name || 'klasse'}.csv`,
                      ['Schüler', 'Fach', 'Typ', 'Note'],
                      classGrades.map((g) => [g.studentName, g.subject, g.gradeType, g.gradeValue])
                    )
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV Export
                </button>
              )}
            </div>

            {classGrades.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Keine Noten für diese Klasse eingetragen.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-3">Schüler</th>
                      <th className="py-2.5 px-3">Fach</th>
                      <th className="py-2.5 px-3">Typ</th>
                      <th className="py-2.5 px-3 text-right">Note</th>
                      <th className="py-2.5 pl-3 text-right">Aktion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                    {classGrades.map((g) => (
                      <tr key={g.id}>
                        <td className="py-3 pr-3 font-medium text-slate-900 dark:text-white">
                          {g.studentName}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {g.subject}
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400 text-xs">
                          {g.gradeType}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                          {g.gradeValue}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ kind: 'grade', item: g })}
                            aria-label="Note löschen"
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {/* Edit Classbook Entry Modal */}
      <Modal
        open={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        title="Klassenbucheintrag bearbeiten"
        subtitle={editingEntry ? `${editingEntry.studentName} · ${formatDateDE(editingEntry.date)}` : ''}
      >
        <form onSubmit={handleUpdateEntry} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Kategorie
            </label>
            <select
              value={editEntryType}
              onChange={(e) =>
                setEditEntryType(e.target.value as 'incident' | 'positive' | 'note')
              }
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            >
              <option value="incident">Vorfall / Regelverstoß</option>
              <option value="positive">Positive Beobachtung</option>
              <option value="note">Sonstige Notiz</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Titel
            </label>
            <input
              type="text"
              maxLength={180}
              value={editEntryTitle}
              onChange={(e) => setEditEntryTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Beschreibung
            </label>
            <textarea
              rows={4}
              maxLength={5000}
              value={editEntryDescription}
              onChange={(e) => setEditEntryDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingEntry(null)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={savingEntry}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Speichern
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Attendance Modal */}
      <Modal
        open={Boolean(editingAtt)}
        onClose={() => setEditingAtt(null)}
        title="Fehlzeit bearbeiten"
        subtitle={editingAtt?.studentName || ''}
      >
        <form onSubmit={handleUpdateAttendance} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Datum
              </label>
              <input
                type="date"
                value={editAttDate}
                onChange={(e) => setEditAttDate(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Stunde
              </label>
              <select
                value={editAttTime}
                onChange={(e) => setEditAttTime(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {TIMES.map((t, idx) => (
                  <option key={t} value={idx + 1}>
                    {idx + 1}. Stunde · {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Status
            </label>
            <select
              value={editAttStatus}
              onChange={(e) => setEditAttStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            >
              <option value="unexcused">Fehlend</option>
              <option value="excused">Krank / entschuldigt</option>
              <option value="late">Verspätet</option>
              <option value="present">Anwesend</option>
            </select>
          </div>
          {editAttStatus === 'late' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Verspätung in Minuten
              </label>
              <input
                type="number"
                min={1}
                max={600}
                value={editAttMinutes}
                onChange={(e) => setEditAttMinutes(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] tabular-nums"
              />
            </div>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingAtt(null)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={savingAttendance}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Speichern
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Eintrag dauerhaft löschen"
        message={
          confirmDelete?.kind === 'entry'
            ? `Soll der Klassenbucheintrag „${confirmDelete.item.title}“ dauerhaft gelöscht werden?`
            : confirmDelete?.kind === 'grade'
              ? `Soll die Note (${confirmDelete.item.gradeValue} in ${confirmDelete.item.subject}) für ${confirmDelete.item.studentName} gelöscht werden?`
              : `Soll die Fehlzeit von ${confirmDelete?.item.studentName || ''} gelöscht werden?`
        }
        confirmLabel="Löschen"
        onConfirm={handleExecuteDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
