import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Download,
  Building2,
  BookOpen,
  MessageSquare,
  CalendarDays,
  Megaphone,
  Flag,
  CheckCircle2,
} from 'lucide-react';
import type {
  CalendarEvent,
  HomeworkItem,
  MessageItem,
  NexoraData,
  NexoraUpdate,
  ProblemReport,
  School,
  Session,
} from '../../types/nexora';
import { TIMES, downloadCsv, formatDateDE, formatDateTimeDE } from '../../utils/format';
import { GERMAN_STATES, getBundeslandName } from '../../utils/holidays';
import { saveSchoolAnnouncements, saveSchoolRecord, supabaseApi } from '../../services/supabase';
import { ConfirmDialog, Modal } from '../ui/Modal';

interface ViewProps {
  data: NexoraData;
  session: Session;
  onReload: () => Promise<void>;
  onNotify: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

/* ---------------- SCHOOLS MANAGEMENT (ADMIN) ---------------- */
export function SchoolsView({ data, session, onReload, onNotify }: ViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<School | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [bundesland, setBundesland] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<School | null>(null);

  function openModal(school: School | null) {
    setEditing(school);
    setName(school?.name || '');
    setCity(school?.city || '');
    setBundesland(school?.bundesland || '');
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Bitte Schulnamen angeben.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveSchoolRecord({
        id: editing?.id,
        name,
        city,
        bundesland,
        existingAnnouncements: editing?.announcements || [],
        accessToken: session.accessToken,
      });
      await onReload();
      setModalOpen(false);
      onNotify(editing ? 'Schule aktualisiert.' : 'Schule angelegt.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Fehler beim Speichern.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await supabaseApi(
        `schools?id=eq.${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      setDeleteTarget(null);
      onNotify('Schule gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Schulen
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Schulstandorte hinzufügen und Stammdaten pflegen.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal(null)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Schule anlegen
        </button>
      </div>

      <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 bg-slate-50/70 dark:bg-[#0d1424]">
                <th className="py-3 px-4">Schule</th>
                <th className="py-3 px-4">Ort</th>
                <th className="py-3 px-4">Bundesland</th>
                <th className="py-3 px-4 text-right">Klassen</th>
                <th className="py-3 px-4 text-right">Schüler</th>
                <th className="py-3 px-4 text-right">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {data.schools.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                    Noch keine Schulen angelegt.
                  </td>
                </tr>
              ) : (
                data.schools.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white flex items-center gap-2.5">
                      <Building2 className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>{s.name}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {s.city || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {s.bundesland ? `${getBundeslandName(s.bundesland)} (${s.bundesland})` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">{s.classes.length}</td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {data.students.filter((st) => st.schoolId === s.id).length}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openModal(s)}
                        aria-label="Schule bearbeiten"
                        className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        aria-label="Schule löschen"
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Schule bearbeiten' : 'Neue Schule'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Schulname
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="z. B. Goethe-Gymnasium"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Ort
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="z. B. München"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Bundesland (für automatische Ferienanzeige)
            </label>
            <select
              value={bundesland}
              onChange={(e) => setBundesland(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            >
              <option value="">— Kein Bundesland zugewiesen —</option>
              {GERMAN_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name} ({st.code})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Während der Schulferien dieses Bundeslands wird im Stundenplan automatisch „Keine Schule! Ferien“ angezeigt.
            </p>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Schule löschen"
        message={`Möchtest du die Schule „${deleteTarget?.name || ''}“ wirklich löschen?`}
        confirmLabel="Schule löschen"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/* ---------------- ATTENDANCE REPORTS (ADMIN / DIRECTOR) ---------------- */
export function AttendanceReportsView({ data, session, onReload, onNotify }: ViewProps) {
  const isAdmin = session.type === 'admin';
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const availableClasses = useMemo(
    () =>
      data.schools
        .filter((s) => isAdmin || s.id === session.schoolId)
        .flatMap((s) => s.classes.map((c) => ({ ...c, schoolName: s.name }))),
    [data.schools, isAdmin, session.schoolId]
  );

  const filtered = useMemo(
    () =>
      data.attendance
        .filter((a) => {
          if (a.status === 'present') return false;
          if (!isAdmin && a.schoolId !== session.schoolId) return false;
          if (classFilter && a.classId !== classFilter) return false;
          if (statusFilter && a.status !== statusFilter) return false;
          return true;
        })
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [classFilter, data.attendance, isAdmin, session.schoolId, statusFilter]
  );

  async function handleDelete(id: string) {
    try {
      await supabaseApi(
        `attendance?id=eq.${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      onNotify('Eintrag gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Fehlzeiten & Krankheitsberichte
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Übersicht aller erfassten Krankmeldungen, unentschuldigten Fehlzeiten und Verspätungen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Klasse filtern"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
          >
            <option value="">Alle Klassen</option>
            {availableClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {isAdmin ? `${c.schoolName} · ${c.name}` : `Klasse ${c.name}`}
              </option>
            ))}
          </select>
          <select
            aria-label="Status filtern"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
          >
            <option value="">Alle Status</option>
            <option value="unexcused">Fehlend</option>
            <option value="excused">Krank / entschuldigt</option>
            <option value="late">Verspätet</option>
          </select>
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'fehlzeiten_bericht.csv',
                  ['Datum', 'Stunde', 'Schüler', 'Klasse', 'Status', 'Verspätung (Min.)'],
                  filtered.map((a) => {
                    const cls = availableClasses.find((c) => c.id === a.classId);
                    return [
                      a.date,
                      `${a.timeIndex}. Std`,
                      a.studentName,
                      cls?.name || '-',
                      a.status,
                      a.lateMinutes || 0,
                    ];
                  })
                )
              }
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              CSV Export
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 bg-slate-50/70 dark:bg-[#0d1424]">
                <th className="py-3 px-4">Datum / Stunde</th>
                <th className="py-3 px-4">Schüler</th>
                <th className="py-3 px-4">Klasse</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                    Keine aktuellen Fehlzeiten gemeldet.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const cls = availableClasses.find((c) => c.id === a.classId);
                  return (
                    <tr key={a.id}>
                      <td className="py-3 px-4 tabular-nums">
                        <div>{formatDateDE(a.date)}</div>
                        <div className="text-xs text-slate-500">
                          {a.timeIndex}. Std · {TIMES[(a.timeIndex || 1) - 1] || ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {a.studentName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {cls?.name || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-medium ${
                            a.status === 'unexcused'
                              ? 'text-rose-600 dark:text-rose-400'
                              : a.status === 'excused'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {a.status === 'excused'
                            ? 'Entschuldigt (Krank)'
                            : a.status === 'late'
                              ? `Verspätet · ${a.lateMinutes} Min.`
                              : 'Unentschuldigt fehlend'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(a.id)}
                          aria-label="Fehlzeit löschen"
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
      </div>
    </div>
  );
}

/* ---------------- HOMEWORK ---------------- */
export function HomeworkView({ data, session, onReload, onNotify }: ViewProps) {
  const canEdit = session.type === 'admin' || session.type === 'director';
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [classId, setClassId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<HomeworkItem | null>(null);

  const availableClasses = useMemo(
    () =>
      data.schools
        .filter((s) => session.type === 'admin' || s.id === session.schoolId)
        .flatMap((s) => s.classes.map((c) => ({ ...c, schoolName: s.name }))),
    [data.schools, session.schoolId, session.type]
  );

  const visibleHomework = useMemo(() => {
    return data.homework.filter((h) => {
      if (session.type === 'admin') return true;
      if (session.type === 'class') return h.classId === session.classId;
      return !h.schoolId || h.schoolId === session.schoolId;
    });
  }, [data.homework, session.classId, session.schoolId, session.type]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const targetCid = classId || availableClasses[0]?.id;
    if (!title.trim() || !targetCid) {
      onNotify('Bitte Titel und Klasse angeben.', 'error');
      return;
    }
    try {
      await supabaseApi(
        'homework',
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            text: text.trim(),
            due_date: dueDate || null,
            class_id: targetCid,
          }),
        },
        session.accessToken
      );
      await onReload();
      setModalOpen(false);
      setTitle('');
      setText('');
      setDueDate('');
      onNotify('Hausaufgabe veröffentlicht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.', 'error');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await supabaseApi(
        `homework?id=eq.${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      setDeleteTarget(null);
      onNotify('Hausaufgabe gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Hausaufgaben
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Aktuelle Aufgaben und Abgabetermine.
          </p>
        </div>
        {canEdit && availableClasses.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setClassId(availableClasses[0]?.id || '');
              setModalOpen(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Hausaufgabe aufgeben
          </button>
        )}
      </div>

      {visibleHomework.length === 0 ? (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
          Keine Hausaufgaben vorhanden.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
          {visibleHomework.map((h) => (
            <article key={h.id} className="p-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-base">
                  <BookOpen className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>{h.title}</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap gap-2">
                  <span>Klasse {h.className}</span>
                  {h.date && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Fällig am {formatDateDE(h.date)}</span>
                    </>
                  )}
                </div>
                {h.text && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-2.5 whitespace-pre-wrap leading-relaxed">
                    {h.text}
                  </p>
                )}
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(h)}
                  aria-label="Hausaufgabe löschen"
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Neue Hausaufgabe">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Klasse
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            >
              {availableClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {session.type === 'admin' ? `${c.schoolName} · ${c.name}` : `Klasse ${c.name}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Titel / Fach
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="z. B. Mathematik Hausaufgabe"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Beschreibung
            </label>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Fällig am
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full sm:w-56 px-3.5 py-2 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Veröffentlichen
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hausaufgabe löschen"
        message={`Soll „${deleteTarget?.title || ''}“ gelöscht werden?`}
        confirmLabel="Löschen"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/* ---------------- MESSAGES ---------------- */
export function MessagesView({ data, session, onReload, onNotify }: ViewProps) {
  const canEdit = session.type === 'admin' || session.type === 'director';
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [schoolId, setSchoolId] = useState(session.schoolId || '');
  const [deleteTarget, setDeleteTarget] = useState<MessageItem | null>(null);

  const visibleMessages = useMemo(
    () =>
      data.messages.filter(
        (m) => session.type === 'admin' || !m.schoolId || m.schoolId === session.schoolId
      ),
    [data.messages, session.schoolId, session.type]
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !text.trim()) {
      onNotify('Bitte Titel und Text eingeben.', 'error');
      return;
    }
    try {
      const targetSchool = session.type === 'admin' ? schoolId || null : session.schoolId || null;
      await supabaseApi(
        'messages',
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            text: text.trim(),
            school_id: targetSchool,
          }),
        },
        session.accessToken
      );
      await onReload();
      setModalOpen(false);
      setTitle('');
      setText('');
      onNotify('Nachricht gesendet.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Senden fehlgeschlagen.', 'error');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await supabaseApi(
        `messages?id=eq.${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      setDeleteTarget(null);
      onNotify('Nachricht gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Nachrichten
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Mitteilungen an die Schulgemeinschaft.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Nachricht senden
          </button>
        )}
      </div>

      {visibleMessages.length === 0 ? (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
          Keine Nachrichten vorhanden.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
          {visibleMessages.map((m) => {
            const school = data.schools.find((s) => s.id === m.schoolId);
            return (
              <article key={m.id} className="p-5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-semibold text-base text-slate-900 dark:text-white">
                    <MessageSquare className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>{m.title}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-2 tabular-nums">
                    <span>{formatDateTimeDE(m.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{school ? school.name : 'Alle Schulen'}</span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-2.5 whitespace-pre-wrap leading-relaxed">
                    {m.text}
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(m)}
                    aria-label="Nachricht löschen"
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Neue Nachricht">
        <form onSubmit={handleSave} className="space-y-4">
          {session.type === 'admin' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Empfänger-Schule
              </label>
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                <option value="">Alle Schulen</option>
                {data.schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Titel
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Nachrichtentext
            </label>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Senden
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Nachricht löschen"
        message={`Soll „${deleteTarget?.title || ''}“ gelöscht werden?`}
        confirmLabel="Löschen"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/* ---------------- CALENDAR EVENTS ---------------- */
export function CalendarView({ data, session, onReload, onNotify }: ViewProps) {
  const canEdit = session.type === 'admin' || session.type === 'director';
  const [modalOpen, setModalOpen] = useState(false);
  const [schoolId, setSchoolId] = useState(session.schoolId || data.schools[0]?.id || '');
  const [eventType, setEventType] = useState('event');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [text, setText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);

  const visibleEvents = useMemo(
    () =>
      data.calendar
        .filter((e) => session.type === 'admin' || e.schoolId === session.schoolId)
        .sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [data.calendar, session.schoolId, session.type]
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const sid = session.type === 'admin' ? schoolId : session.schoolId || '';
    if (!sid || !title.trim() || !date) {
      onNotify('Bitte Schule, Titel und Datum ausfüllen.', 'error');
      return;
    }
    const prefixMap: Record<string, string> = {
      event: 'Schulveranstaltung',
      trip: 'Ausflug',
      sports: 'Sportveranstaltung',
      exam: 'Prüfung / Projekttag',
    };
    const finalTitle = `${prefixMap[eventType] || 'Veranstaltung'}: ${title.trim()}`;
    try {
      await supabaseApi(
        'calendar',
        {
          method: 'POST',
          body: JSON.stringify({
            school_id: sid,
            title: finalTitle,
            event_date: date,
            text: text.trim(),
          }),
        },
        session.accessToken
      );
      await onReload();
      setModalOpen(false);
      setTitle('');
      setDate('');
      setText('');
      onNotify('Veranstaltung gespeichert.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.', 'error');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await supabaseApi(
        `calendar?id=eq.${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      setDeleteTarget(null);
      onNotify('Veranstaltung gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Schulveranstaltungen
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Termine erscheinen automatisch in der jeweiligen Woche des Stundenplans.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setSchoolId(session.schoolId || data.schools[0]?.id || '');
              setModalOpen(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Veranstaltung eintragen
          </button>
        )}
      </div>

      {visibleEvents.length === 0 ? (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
          Keine Schulveranstaltungen eingetragen.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
          {visibleEvents.map((ev) => {
            const school = data.schools.find((s) => s.id === ev.schoolId);
            return (
              <article key={ev.id} className="p-5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-semibold text-base text-slate-900 dark:text-white">
                    <CalendarDays className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>{ev.title}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-2 tabular-nums">
                    <span>{formatDateDE(ev.date)}</span>
                    {school && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{school.name}</span>
                      </>
                    )}
                  </div>
                  {ev.text && (
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-2.5 whitespace-pre-wrap">
                      {ev.text}
                    </p>
                  )}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ev)}
                    aria-label="Veranstaltung löschen"
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schulveranstaltung eintragen">
        <form onSubmit={handleSave} className="space-y-4">
          {session.type === 'admin' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schule
              </label>
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {data.schools.map((s) => (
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
                Kategorie
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                <option value="event">Schulveranstaltung</option>
                <option value="trip">Ausflug</option>
                <option value="sports">Sportveranstaltung</option>
                <option value="exam">Prüfung / Projekttag</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Datum
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Titel
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="z. B. Ausflug ins Museum"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Hinweise
            </label>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Treffpunkt, Uhrzeit, Hinweise…"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Speichern
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Veranstaltung löschen"
        message={`Soll „${deleteTarget?.title || ''}“ gelöscht werden?`}
        confirmLabel="Löschen"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/* ---------------- ANNOUNCEMENTS ---------------- */
export function AnnouncementsView({ data, session, onReload, onNotify }: ViewProps) {
  const canEdit = session.type === 'admin' || session.type === 'director';
  const [modalOpen, setModalOpen] = useState(false);
  const [schoolId, setSchoolId] = useState(session.schoolId || data.schools[0]?.id || '');
  const [text, setText] = useState('');

  const scopedSchools = useMemo(
    () =>
      data.schools.filter((s) => session.type === 'admin' || s.id === session.schoolId),
    [data.schools, session.schoolId, session.type]
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const sid = session.type === 'admin' ? schoolId : session.schoolId || '';
    const school = data.schools.find((s) => s.id === sid);
    if (!school || !text.trim()) {
      onNotify('Bitte Schule und Text angeben.', 'error');
      return;
    }
    try {
      const updated = [...(school.announcements || []), text.trim()];
      await saveSchoolAnnouncements(school, updated, session.accessToken);
      await onReload();
      setModalOpen(false);
      setText('');
      onNotify('Ankündigung veröffentlicht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.', 'error');
    }
  }

  async function handleDelete(sid: string, idx: number) {
    const school = data.schools.find((s) => s.id === sid);
    if (!school) return;
    try {
      const updated = [...school.announcements];
      updated.splice(idx, 1);
      await saveSchoolAnnouncements(school, updated, session.accessToken);
      await onReload();
      onNotify('Ankündigung entfernt.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  const flatAnnouncements = scopedSchools.flatMap((s) =>
    (s.announcements || []).map((ann, idx) => ({ schoolId: s.id, schoolName: s.name, ann, idx }))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ankündigungen
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Schulweite Hinweise und aktuelle Informationen.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setSchoolId(session.schoolId || data.schools[0]?.id || '');
              setModalOpen(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Ankündigung
          </button>
        )}
      </div>

      {flatAnnouncements.length === 0 ? (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
          Keine Ankündigungen vorhanden.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
          {flatAnnouncements.map((item) => (
            <div
              key={`${item.schoolId}-${item.idx}`}
              className="p-5 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <Megaphone className="w-4 h-4 text-blue-500 shrink-0 mt-1" />
                <div>
                  {session.type === 'admin' && (
                    <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-0.5">
                      {item.schoolName}
                    </div>
                  )}
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {item.ann}
                  </p>
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => handleDelete(item.schoolId, item.idx)}
                  aria-label="Ankündigung löschen"
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Neue Ankündigung">
        <form onSubmit={handleSave} className="space-y-4">
          {session.type === 'admin' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Schule
              </label>
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {data.schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Ankündigungstext
            </label>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="z. B. Morgen beginnt der Unterricht zur 2. Stunde…"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Veröffentlichen
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ---------------- PROBLEM REPORTS ---------------- */
export function ReportProblemView({ data, session, onReload, onNotify }: ViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      onNotify('Bitte Betreff und Beschreibung ausfüllen.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const sId =
        session.schoolId ||
        data.schools.find((s) => s.classes.some((c) => c.id === session.classId))?.id ||
        null;
      const reporterType =
        session.type === 'admin'
          ? 'Administrator'
          : session.type === 'director'
            ? 'Schuldirektor'
            : session.type === 'teacher'
              ? 'Lehrkraft'
              : 'Schüler/Klasse';
      const reporterName =
        session.type === 'director'
          ? session.name || ''
          : session.type === 'teacher'
            ? data.teachers.find((t) => t.id === session.teacherId)?.name || ''
            : session.type === 'class'
              ? data.schools
                  .find((s) => s.id === session.schoolId)
                  ?.classes.find((c) => c.id === session.classId)?.name || ''
              : session.email || '';

      await supabaseApi(
        'problem_reports',
        {
          method: 'POST',
          body: JSON.stringify({
            school_id: sId,
            reporter_type: reporterType,
            reporter_name: reporterName,
            title: title.trim(),
            description: description.trim(),
            status: 'offen',
          }),
        },
        session.accessToken
      );
      await onReload();
      setTitle('');
      setDescription('');
      onNotify('Problem wurde gemeldet.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Meldung fehlgeschlagen.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Problem melden
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Melde einen Fehler oder ein technisches Problem direkt an die Administration.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Betreff
          </label>
          <input
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="z. B. Stundenplan zeigt falsche Stunde"
            className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Beschreibung
          </label>
          <textarea
            rows={5}
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Was ist passiert? Was hast du erwartet?"
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
          />
        </div>
        <div className="flex items-center justify-between gap-4 pt-1">
          <span className="text-xs text-slate-500">Bitte keine Passwörter eintragen.</span>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Flag className="w-4 h-4" />
            {submitting ? 'Sende…' : 'Problem absenden'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ReportedProblemsView({ data, session, onReload, onNotify }: ViewProps) {
  const [deleteTarget, setDeleteTarget] = useState<ProblemReport | null>(null);

  async function updateStatus(id: string, status: string) {
    try {
      await supabaseApi(
        `problem_reports?id=eq.${encodeURIComponent(id)}`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
        session.accessToken
      );
      await onReload();
      onNotify(`Status auf „${status}“ gesetzt.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status-Update fehlgeschlagen.', 'error');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await supabaseApi(
        `problem_reports?id=eq.${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      setDeleteTarget(null);
      onNotify('Meldung gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Gemeldete Probleme
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Bearbeite Rückmeldungen von Schülern, Lehrkräften und Direktoren.
        </p>
      </div>

      {data.problemReports.length === 0 ? (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
          Noch keine Probleme gemeldet.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
          {data.problemReports.map((r) => {
            const school = data.schools.find((s) => s.id === r.schoolId);
            return (
              <article key={r.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-base text-slate-900 dark:text-white">
                      {r.title}
                    </h2>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-2">
                      <span>{r.reporterType}</span>
                      {r.reporterName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{r.reporterName}</span>
                        </>
                      )}
                      {school && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{school.name}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTimeDE(r.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Status ändern"
                      value={r.status}
                      onChange={(e) => updateStatus(r.id, e.target.value)}
                      className="min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
                    >
                      <option value="offen">Offen</option>
                      <option value="in Bearbeitung">In Bearbeitung</option>
                      <option value="gelöst">Gelöst</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(r)}
                      aria-label="Meldung löschen"
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {r.description}
                </p>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Problemmeldung löschen"
        message={`Soll „${deleteTarget?.title || ''}“ gelöscht werden?`}
        confirmLabel="Löschen"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/* ---------------- UPDATES ---------------- */
export function UpdatesView({
  data,
  session,
  adminMode = false,
  onReload,
  onNotify,
}: ViewProps & { adminMode?: boolean }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NexoraUpdate | null>(null);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      onNotify('Bitte Titel und Beschreibung ausfüllen.', 'error');
      return;
    }
    setSaving(true);
    try {
      await supabaseApi(
        'nexora_updates',
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            created_by: session.email || 'Administrator',
          }),
        },
        session.accessToken
      );
      await onReload();
      setTitle('');
      setDescription('');
      onNotify('Update veröffentlicht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Veröffentlichen fehlgeschlagen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await supabaseApi(
        `nexora_updates?id=eq.${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      setDeleteTarget(null);
      onNotify('Update gelöscht.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {adminMode ? 'Updates verwalten' : 'Nexora Updates'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Aktuelle Neuigkeiten und Änderungen an der Plattform.
        </p>
      </div>

      {adminMode && session.type === 'admin' && (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-2xl space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Neues Update veröffentlichen
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Titel
            </label>
            <input
              type="text"
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="z. B. Neue Analysetools verfügbar"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Beschreibung
            </label>
            <textarea
              rows={4}
              maxLength={8000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Beschreibe die Neuerungen…"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Veröffentliche…' : 'Update veröffentlichen'}
          </button>
        </form>
      )}

      {data.updates.length === 0 ? (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
          Noch keine Updates veröffentlicht.
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
          {data.updates.map((u) => (
            <article key={u.id} className="p-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                  {u.title}
                </h3>
                <div className="text-xs text-slate-500 mt-1 tabular-nums">
                  {formatDateTimeDE(u.createdAt)} · {u.createdBy}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-2.5 whitespace-pre-wrap leading-relaxed">
                  {u.description}
                </p>
              </div>
              {adminMode && session.type === 'admin' && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(u)}
                  aria-label="Update löschen"
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Update löschen"
        message={`Soll „${deleteTarget?.title || ''}“ gelöscht werden?`}
        confirmLabel="Löschen"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
