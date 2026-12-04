import React, { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Users,
  GraduationCap,
  UserCheck,
  ShieldCheck,
  Edit2,
  Trash2,
  Upload,
  KeyRound,
  ArrowRightLeft,
} from 'lucide-react';
import type {
  NexoraData,
  SchoolClass,
  SchoolDirector,
  Session,
  Student,
  Teacher,
} from '../../types/nexora';
import { formatDateDE, getSchoolSubjects } from '../../utils/format';
import {
  createDirectorAccount,
  deleteDirectorAccount,
  supabaseApi,
} from '../../services/supabase';
import { ConfirmDialog, Modal } from '../ui/Modal';

interface UserManagementProps {
  data: NexoraData;
  session: Session;
  onReload: () => Promise<void>;
  onNotify: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

type UserTab = 'students' | 'classes' | 'teachers' | 'directors';

export function UserManagement({ data, session, onReload, onNotify }: UserManagementProps) {
  const isAdmin = session.type === 'admin';
  const [activeTab, setActiveTab] = useState<UserTab>('students');
  const [search, setSearch] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<string>(
    isAdmin ? '' : session.schoolId || ''
  );
  const [classFilter, setClassFilter] = useState<string>('');

  // Student single & bulk modals
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [stSchoolId, setStSchoolId] = useState('');
  const [stClassId, setStClassId] = useState('');
  const [stName, setStName] = useState('');

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkSchoolId, setBulkSchoolId] = useState('');
  const [bulkClassId, setBulkClassId] = useState('');
  const [bulkText, setBulkText] = useState('');

  // Class modal
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [clSchoolId, setClSchoolId] = useState('');
  const [clName, setClName] = useState('');
  const [clUsername, setClUsername] = useState('');
  const [clPassword, setClPassword] = useState('');

  // Teacher modal
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [tSchoolId, setTSchoolId] = useState('');
  const [tName, setTName] = useState('');
  const [tUsername, setTUsername] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tSubjects, setTSubjects] = useState<string[]>([]);
  const [tCustomSubject, setTCustomSubject] = useState('');

  // Director modal
  const [directorModalOpen, setDirectorModalOpen] = useState(false);
  const [dirSchoolId, setDirSchoolId] = useState('');
  const [dirName, setDirName] = useState('');
  const [dirPassword, setDirPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'student'; item: Student }
    | { kind: 'class'; item: SchoolClass }
    | { kind: 'teacher'; item: Teacher }
    | { kind: 'director'; item: SchoolDirector }
    | null
  >(null);

  const effectiveSchoolId = isAdmin ? schoolFilter : session.schoolId || '';

  const scopedSchools = useMemo(
    () => (isAdmin ? data.schools : data.schools.filter((s) => s.id === session.schoolId)),
    [data.schools, isAdmin, session.schoolId]
  );

  const allScopedClasses = useMemo(() => {
    const list: (SchoolClass & { schoolName: string })[] = [];
    scopedSchools.forEach((s) => {
      if (effectiveSchoolId && s.id !== effectiveSchoolId) return;
      s.classes.forEach((c) => list.push({ ...c, schoolName: s.name }));
    });
    return list;
  }, [effectiveSchoolId, scopedSchools]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.students
      .filter((st) => {
        if (!isAdmin && st.schoolId !== session.schoolId) return false;
        if (effectiveSchoolId && st.schoolId !== effectiveSchoolId) return false;
        if (classFilter && st.classId !== classFilter) return false;
        if (!q) return true;
        const cls = allScopedClasses.find((c) => c.id === st.classId);
        return `${st.name} ${cls?.name || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }, [allScopedClasses, classFilter, data.students, effectiveSchoolId, isAdmin, search, session.schoolId]);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allScopedClasses.filter((c) =>
      !q ? true : `${c.name} ${c.username} ${c.schoolName}`.toLowerCase().includes(q)
    );
  }, [allScopedClasses, search]);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.teachers
      .filter((t) => {
        if (!isAdmin && t.schoolId !== session.schoolId) return false;
        if (effectiveSchoolId && t.schoolId !== effectiveSchoolId) return false;
        if (!q) return true;
        return `${t.name} ${t.username} ${t.subject}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }, [data.teachers, effectiveSchoolId, isAdmin, search, session.schoolId]);

  const filteredDirectors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.directors.filter((d) => {
      if (effectiveSchoolId && d.schoolId !== effectiveSchoolId) return false;
      if (!q) return true;
      const school = data.schools.find((s) => s.id === d.schoolId);
      return `${d.displayName} ${school?.name || ''}`.toLowerCase().includes(q);
    });
  }, [data.directors, data.schools, effectiveSchoolId, search]);

  // Open modals
  function openStudentModal(student: Student | null) {
    const defaultSchool = student?.schoolId || effectiveSchoolId || scopedSchools[0]?.id || '';
    const schoolObj = data.schools.find((s) => s.id === defaultSchool);
    setEditingStudent(student);
    setStSchoolId(defaultSchool);
    setStClassId(student?.classId || classFilter || schoolObj?.classes[0]?.id || '');
    setStName(student?.name || '');
    setStudentModalOpen(true);
  }

  function openBulkModal() {
    const defaultSchool = effectiveSchoolId || scopedSchools[0]?.id || '';
    const schoolObj = data.schools.find((s) => s.id === defaultSchool);
    setBulkSchoolId(defaultSchool);
    setBulkClassId(classFilter || schoolObj?.classes[0]?.id || '');
    setBulkText('');
    setBulkModalOpen(true);
  }

  function openClassModal(cls: SchoolClass | null) {
    setEditingClass(cls);
    setClSchoolId(cls?.schoolId || effectiveSchoolId || scopedSchools[0]?.id || '');
    setClName(cls?.name || '');
    setClUsername(cls?.username || '');
    setClPassword('');
    setClassModalOpen(true);
  }

  function openTeacherModal(teacher: Teacher | null) {
    setEditingTeacher(teacher);
    setTSchoolId(teacher?.schoolId || effectiveSchoolId || scopedSchools[0]?.id || '');
    setTName(teacher?.name || '');
    setTUsername(teacher?.username || '');
    setTPassword('');
    setTSubjects(
      teacher?.subject
        ? teacher.subject
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
        : []
    );
    setTCustomSubject('');
    setTeacherModalOpen(true);
  }

  function openDirectorModal() {
    setDirSchoolId(effectiveSchoolId || data.schools[0]?.id || '');
    setDirName('');
    setDirPassword('');
    setDirectorModalOpen(true);
  }

  // Save handlers
  async function handleSaveStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!stName.trim() || !stSchoolId || !stClassId) {
      onNotify('Bitte Schule, Klasse und Name angeben.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingStudent) {
        await supabaseApi(
          `students?id=eq.${encodeURIComponent(editingStudent.id)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              school_id: stSchoolId,
              class_id: stClassId,
              name: stName.trim(),
            }),
          },
          session.accessToken
        );
      } else {
        await supabaseApi(
          'students',
          {
            method: 'POST',
            body: JSON.stringify({
              school_id: stSchoolId,
              class_id: stClassId,
              name: stName.trim(),
            }),
          },
          session.accessToken
        );
      }
      await onReload();
      setStudentModalOpen(false);
      onNotify(editingStudent ? 'Schüler aktualisiert.' : 'Schüler hinzugefügt.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    const names = bulkText
      .split(/\r?\n|,|;/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!bulkSchoolId || !bulkClassId || names.length === 0) {
      onNotify('Bitte Klasse wählen und mindestens einen Namen eingeben.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = names.map((name) => ({
        school_id: bulkSchoolId,
        class_id: bulkClassId,
        name,
      }));
      await supabaseApi(
        'students',
        { method: 'POST', body: JSON.stringify(payload) },
        session.accessToken
      );
      await onReload();
      setBulkModalOpen(false);
      onNotify(`${names.length} Schüler erfolgreich importiert.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk-Import fehlgeschlagen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveClass(e: React.FormEvent) {
    e.preventDefault();
    if (!clSchoolId || !clName.trim() || !clUsername.trim()) {
      onNotify('Schule, Klassenname und Benutzername sind erforderlich.', 'error');
      return;
    }
    if (!editingClass && !clPassword) {
      onNotify('Bitte ein Passwort für den neuen Klassenzugang festlegen.', 'error');
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, string> = {
        school_id: clSchoolId,
        name: clName.trim(),
        username: clUsername.trim(),
      };
      if (clPassword) body.password_hash = clPassword;
      if (editingClass) {
        await supabaseApi(
          `classes?id=eq.${encodeURIComponent(editingClass.id)}`,
          { method: 'PATCH', body: JSON.stringify(body) },
          session.accessToken
        );
      } else {
        await supabaseApi(
          'classes',
          { method: 'POST', body: JSON.stringify(body) },
          session.accessToken
        );
      }
      await onReload();
      setClassModalOpen(false);
      onNotify(editingClass ? 'Klasse aktualisiert.' : 'Klasse erstellt.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Klasse konnte nicht gespeichert werden.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTeacher(e: React.FormEvent) {
    e.preventDefault();
    const schoolId = isAdmin ? tSchoolId : session.schoolId || '';
    if (!schoolId || !tName.trim() || !tUsername.trim()) {
      onNotify('Name und Kürzel sind erforderlich.', 'error');
      return;
    }
    if (!editingTeacher && !tPassword) {
      onNotify('Bitte beim Anlegen einer Lehrkraft ein Passwort festlegen.', 'error');
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, string> = {
        school_id: schoolId,
        name: tName.trim(),
        username: tUsername.trim(),
        subject: tSubjects.join(', '),
      };
      if (tPassword) body.password_hash = tPassword;
      if (editingTeacher) {
        await supabaseApi(
          `teachers?id=eq.${encodeURIComponent(editingTeacher.id)}`,
          { method: 'PATCH', body: JSON.stringify(body) },
          session.accessToken
        );
      } else {
        await supabaseApi(
          'teachers',
          { method: 'POST', body: JSON.stringify(body) },
          session.accessToken
        );
      }
      await onReload();
      setTeacherModalOpen(false);
      onNotify(editingTeacher ? 'Lehrkraft aktualisiert.' : 'Lehrkraft angelegt.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDirector(e: React.FormEvent) {
    e.preventDefault();
    if (!session.accessToken || !dirSchoolId || !dirName.trim() || dirPassword.length < 8) {
      onNotify('Schule, Name und ein Passwort mit mindestens 8 Zeichen angeben.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createDirectorAccount(session.accessToken, dirSchoolId, dirName.trim(), dirPassword);
      await onReload();
      setDirectorModalOpen(false);
      onNotify('Schuldirektor-Konto erstellt.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erstellen fehlgeschlagen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      if (deleteTarget.kind === 'student') {
        await supabaseApi(
          `students?id=eq.${encodeURIComponent(deleteTarget.item.id)}`,
          { method: 'DELETE' },
          session.accessToken
        );
      } else if (deleteTarget.kind === 'class') {
        await supabaseApi(
          `classes?id=eq.${encodeURIComponent(deleteTarget.item.id)}`,
          { method: 'DELETE' },
          session.accessToken
        );
      } else if (deleteTarget.kind === 'teacher') {
        await supabaseApi(
          `teachers?id=eq.${encodeURIComponent(deleteTarget.item.id)}`,
          { method: 'DELETE' },
          session.accessToken
        );
      } else if (deleteTarget.kind === 'director' && session.accessToken) {
        await deleteDirectorAccount(session.accessToken, deleteTarget.item.id);
      }
      await onReload();
      setDeleteTarget(null);
      onNotify('Eintrag gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const teacherAvailableSubjects = useMemo(() => {
    const base = getSchoolSubjects(data.schools, tSchoolId || effectiveSchoolId);
    const merged = new Set([...base, ...tSubjects]);
    return Array.from(merged).sort((a, b) => a.localeCompare(b, 'de'));
  }, [data.schools, effectiveSchoolId, tSchoolId, tSubjects]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Benutzerverwaltung
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Zentrale Verwaltung für Schülerlisten, Klassenzugänge, Lehrkräfte{isAdmin ? ' und Schuldirektoren' : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === 'students' && (
            <>
              <button
                type="button"
                onClick={openBulkModal}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium inline-flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Upload className="w-4 h-4" />
                Bulk-Import
              </button>
              <button
                type="button"
                onClick={() => openStudentModal(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Schüler hinzufügen
              </button>
            </>
          )}
          {activeTab === 'classes' && (
            <button
              type="button"
              onClick={() => openClassModal(null)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Users className="w-4 h-4" />
              Klasse erstellen
            </button>
          )}
          {activeTab === 'teachers' && (
            <button
              type="button"
              onClick={() => openTeacherModal(null)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              Lehrer hinzufügen
            </button>
          )}
          {activeTab === 'directors' && isAdmin && (
            <button
              type="button"
              onClick={openDirectorModal}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Direktor erstellen
            </button>
          )}
        </div>
      </div>

      {/* Role Tabs + Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'students'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Schüler ({filteredStudents.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('classes')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'classes'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            Klassen ({filteredClasses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('teachers')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'teachers'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            Lehrer ({filteredTeachers.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('directors')}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                activeTab === 'directors'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Direktoren ({filteredDirectors.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Suchen…"
              className="w-full pl-9 pr-3 py-2 min-h-[40px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
            />
          </div>
          {isAdmin && (
            <select
              aria-label="Nach Schule filtern"
              value={schoolFilter}
              onChange={(e) => {
                setSchoolFilter(e.target.value);
                setClassFilter('');
              }}
              className="min-h-[40px] px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
            >
              <option value="">Alle Schulen</option>
              {data.schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {activeTab === 'students' && (
            <select
              aria-label="Nach Klasse filtern"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="min-h-[40px] px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
            >
              <option value="">Alle Klassen</option>
              {allScopedClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {isAdmin ? `${c.schoolName} · ${c.name}` : `Klasse ${c.name}`}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Content Table */}
      <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {activeTab === 'students' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 bg-slate-50/70 dark:bg-[#0d1424]">
                  <th className="py-3 px-4">Schülername</th>
                  <th className="py-3 px-4">Klasse</th>
                  {isAdmin && <th className="py-3 px-4">Schule</th>}
                  <th className="py-3 px-4 text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 4 : 3}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      Keine Schüler gefunden. Füge einzelne Schüler hinzu oder nutze den Bulk-Import.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st) => {
                    const school = data.schools.find((s) => s.id === st.schoolId);
                    const cls = school?.classes.find((c) => c.id === st.classId);
                    return (
                      <tr key={st.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                          {st.name}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {cls?.name || '—'}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                            {school?.name || '—'}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openStudentModal(st)}
                            title="Bearbeiten / Klasse wechseln"
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10"
                          >
                            <ArrowRightLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: 'student', item: st })}
                            title="Löschen"
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'classes' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 bg-slate-50/70 dark:bg-[#0d1424]">
                  <th className="py-3 px-4">Klasse</th>
                  {isAdmin && <th className="py-3 px-4">Schule</th>}
                  <th className="py-3 px-4">Benutzername</th>
                  <th className="py-3 px-4 text-right">Schüler</th>
                  <th className="py-3 px-4 text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                {filteredClasses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 5 : 4}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      Keine Klassen gefunden.
                    </td>
                  </tr>
                ) : (
                  filteredClasses.map((c) => {
                    const count = data.students.filter((st) => st.classId === c.id).length;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {c.name}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                            {c.schoolName}
                          </td>
                        )}
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {c.username}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <button
                            type="button"
                            onClick={() => {
                              setClassFilter(c.id);
                              setActiveTab('students');
                            }}
                            className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                          >
                            {count} Schüler
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openClassModal(c)}
                            title="Bearbeiten / Passwort zurücksetzen"
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: 'class', item: c })}
                            title="Klasse löschen"
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'teachers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 bg-slate-50/70 dark:bg-[#0d1424]">
                  <th className="py-3 px-4">Name</th>
                  {isAdmin && <th className="py-3 px-4">Schule</th>}
                  <th className="py-3 px-4">Kürzel</th>
                  <th className="py-3 px-4">Fächer</th>
                  <th className="py-3 px-4 text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                {filteredTeachers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 5 : 4}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      Keine Lehrkräfte gefunden.
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((t) => {
                    const school = data.schools.find((s) => s.id === t.schoolId);
                    return (
                      <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {t.name}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                            {school?.name || '—'}
                          </td>
                        )}
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {t.username}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {t.subject || '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openTeacherModal(t)}
                            title="Lehrer bearbeiten"
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: 'teacher', item: t })}
                            title="Lehrer löschen"
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'directors' && isAdmin && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 bg-slate-50/70 dark:bg-[#0d1424]">
                  <th className="py-3 px-4">Direktor-Name</th>
                  <th className="py-3 px-4">Zugewiesene Schule</th>
                  <th className="py-3 px-4">Erstellt am</th>
                  <th className="py-3 px-4 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                {filteredDirectors.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      Noch keine Schuldirektor-Konten vorhanden.
                    </td>
                  </tr>
                ) : (
                  filteredDirectors.map((d) => {
                    const school = data.schools.find((s) => s.id === d.schoolId);
                    return (
                      <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {d.displayName}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {school?.name || 'Schule gelöscht'}
                        </td>
                        <td className="py-3 px-4 text-slate-500 tabular-nums">
                          {formatDateDE(d.createdAt.slice(0, 10))}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: 'director', item: d })}
                            title="Zugang löschen"
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Single Student Modal */}
      <Modal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={editingStudent ? 'Schüler bearbeiten' : 'Schüler hinzufügen'}
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schule
              </label>
              <select
                value={stSchoolId}
                onChange={(e) => {
                  const newSid = e.target.value;
                  setStSchoolId(newSid);
                  const sc = data.schools.find((s) => s.id === newSid);
                  setStClassId(sc?.classes[0]?.id || '');
                }}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {scopedSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Klasse
            </label>
            <select
              value={stClassId}
              onChange={(e) => setStClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            >
              {(data.schools.find((s) => s.id === stSchoolId)?.classes || []).map((c) => (
                <option key={c.id} value={c.id}>
                  Klasse {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Vor- und Nachname
            </label>
            <input
              type="text"
              value={stName}
              onChange={(e) => setStName(e.target.value)}
              placeholder="z. B. Lena Schneider"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setStudentModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Speichern
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Student Import Modal */}
      <Modal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="Schülerlisten Bulk-Import"
        subtitle="Füge mehrere Schüler gleichzeitig ein (eine Zeile oder kommagetrennt je Name)."
      >
        <form onSubmit={handleBulkImport} className="space-y-4">
          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schule
              </label>
              <select
                value={bulkSchoolId}
                onChange={(e) => {
                  const newSid = e.target.value;
                  setBulkSchoolId(newSid);
                  const sc = data.schools.find((s) => s.id === newSid);
                  setBulkClassId(sc?.classes[0]?.id || '');
                }}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {scopedSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Zielklasse
            </label>
            <select
              value={bulkClassId}
              onChange={(e) => setBulkClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            >
              {(data.schools.find((s) => s.id === bulkSchoolId)?.classes || []).map((c) => (
                <option key={c.id} value={c.id}>
                  Klasse {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Namen (ein Name pro Zeile)
            </label>
            <textarea
              rows={6}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'Max Mustermann\nAnna Beispiel\nTim Weber'}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setBulkModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Importieren
            </button>
          </div>
        </form>
      </Modal>

      {/* Class Modal */}
      <Modal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title={editingClass ? 'Klassenzugang bearbeiten' : 'Neue Klasse erstellen'}
      >
        <form onSubmit={handleSaveClass} className="space-y-4">
          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schule
              </label>
              <select
                value={clSchoolId}
                onChange={(e) => setClSchoolId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {scopedSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Klassenname
            </label>
            <input
              type="text"
              value={clName}
              onChange={(e) => setClName(e.target.value)}
              placeholder="z. B. 10a"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Benutzername für Anmeldung
            </label>
            <input
              type="text"
              value={clUsername}
              onChange={(e) => setClUsername(e.target.value)}
              placeholder="z. B. 10a"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {editingClass ? 'Neues Passwort (optional)' : 'Passwort'}
            </label>
            <input
              type="password"
              value={clPassword}
              onChange={(e) => setClPassword(e.target.value)}
              placeholder={editingClass ? 'Leer lassen zum Beibehalten' : 'Passwort festlegen'}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setClassModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Speichern
            </button>
          </div>
        </form>
      </Modal>

      {/* Teacher Modal */}
      <Modal
        open={teacherModalOpen}
        onClose={() => setTeacherModalOpen(false)}
        title={editingTeacher ? 'Lehrkraft bearbeiten' : 'Lehrkraft hinzufügen'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveTeacher} className="space-y-4">
          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schule
              </label>
              <select
                value={tSchoolId}
                onChange={(e) => setTSchoolId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {scopedSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Name
              </label>
              <input
                type="text"
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="z. B. Frau Müller"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Benutzername / Kürzel
              </label>
              <input
                type="text"
                value={tUsername}
                onChange={(e) => setTUsername(e.target.value)}
                placeholder="z. B. MUE"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Unterrichtsfächer (Mehrfachauswahl)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]">
              {teacherAvailableSubjects.map((sub) => {
                const checked = tSubjects.includes(sub);
                return (
                  <label
                    key={sub}
                    className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) setTSubjects((prev) => [...prev, sub]);
                        else setTSubjects((prev) => prev.filter((x) => x !== sub));
                      }}
                      className="w-4 h-4 rounded border-slate-300 text-blue-600"
                    />
                    <span className="truncate">{sub}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex gap-2 mt-2">
              <input
                type="text"
                value={tCustomSubject}
                onChange={(e) => setTCustomSubject(e.target.value)}
                placeholder="Eigenes Fach hinzufügen…"
                className="flex-1 px-3 py-2 min-h-[38px] text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
              <button
                type="button"
                onClick={() => {
                  const s = tCustomSubject.trim();
                  if (s && !tSubjects.includes(s)) {
                    setTSubjects((prev) => [...prev, s]);
                    setTCustomSubject('');
                  }
                }}
                className="px-3 py-2 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Hinzufügen
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {editingTeacher ? 'Neues Passwort (optional)' : 'Passwort'}
            </label>
            <input
              type="password"
              value={tPassword}
              onChange={(e) => setTPassword(e.target.value)}
              placeholder={editingTeacher ? 'Leer lassen zum Beibehalten' : 'Passwort festlegen'}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setTeacherModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Speichern
            </button>
          </div>
        </form>
      </Modal>

      {/* Director Modal */}
      <Modal
        open={directorModalOpen}
        onClose={() => setDirectorModalOpen(false)}
        title="Schuldirektor-Konto erstellen"
        subtitle="Über Supabase Edge Function school-director-auth"
      >
        <form onSubmit={handleSaveDirector} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Zugewiesene Schule
            </label>
            <select
              value={dirSchoolId}
              onChange={(e) => setDirSchoolId(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            >
              {data.schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.city ? ` · ${s.city}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Direktor-Name / Anmeldename
            </label>
            <input
              type="text"
              value={dirName}
              onChange={(e) => setDirName(e.target.value)}
              placeholder="z. B. Max Mustermann"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Passwort (mind. 8 Zeichen)
            </label>
            <input
              type="password"
              minLength={8}
              value={dirPassword}
              onChange={(e) => setDirPassword(e.target.value)}
              placeholder="Mindestens 8 Zeichen"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setDirectorModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Konto erstellen
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Benutzer oder Klasse löschen"
        message={
          deleteTarget?.kind === 'student'
            ? `Soll der Schüler „${deleteTarget.item.name}“ wirklich gelöscht werden?`
            : deleteTarget?.kind === 'class'
              ? `Soll die Klasse „${deleteTarget.item.name}“ wirklich gelöscht werden?`
              : deleteTarget?.kind === 'teacher'
                ? `Soll die Lehrkraft „${deleteTarget.item.name}“ wirklich gelöscht werden?`
                : `Soll der Direktor-Zugang „${deleteTarget?.item.displayName || ''}“ gelöscht werden?`
        }
        confirmLabel="Löschen"
        loading={saving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
