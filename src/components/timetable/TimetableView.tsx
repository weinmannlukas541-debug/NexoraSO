import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Plus,
  BookOpen,
  AlertCircle,
  Clock,
  MapPin,
  User,
  Trash2,
  Palette,
} from 'lucide-react';
import type { Lesson, NexoraData, School, Session } from '../../types/nexora';
import {
  DAYS,
  LESSON_COLORS,
  MAX_WEEKS_AHEAD,
  SHORT_DAYS,
  TIME_ENDINGS,
  TIMES,
  areLessonsMergeable,
  buildCustomLessonStyle,
  extractHexFromLessonStyle,
  formatDateDE,
  getLessonOverride,
  getSchoolSubjects,
  getWeekBounds,
  getWeekDayDateLabel,
  getWeekDisplayLabel,
  getWeekKey,
  hexToRgb,
  matchLessonColor,
  packLessonNote,
  teacherOwnsLesson,
} from '../../utils/format';
import { saveTeacherLessonRpc, supabaseApi } from '../../services/supabase';
import { ConfirmDialog, Modal } from '../ui/Modal';

interface TimetableViewProps {
  data: NexoraData;
  session: Session;
  teacherLessonsMode?: boolean;
  onReload: () => Promise<void>;
  onNotify: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

interface UntisTileAppearance {
  className: string;
  style?: React.CSSProperties;
  dotColor: string;
}

function getUntisTileAppearance(
  rawColor: string,
  status: 'normal' | 'cancelled' | 'substitution'
): UntisTileAppearance {
  if (status === 'cancelled') {
    return {
      className:
        'bg-rose-500/10 border-rose-500/35 border-dashed text-rose-800 dark:text-rose-200',
      dotColor: '#ef4444',
    };
  }
  if (status === 'substitution') {
    return {
      className:
        'bg-emerald-500/12 border-emerald-500/40 text-emerald-900 dark:text-emerald-200',
      dotColor: '#10b981',
    };
  }
  const color = matchLessonColor(rawColor);
  if (color.customHex) {
    const rgb = hexToRgb(color.customHex);
    if (rgb) {
      return {
        className: 'text-slate-900 dark:text-slate-100',
        style: {
          backgroundColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`,
          borderColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.45)`,
        },
        dotColor: color.customHex,
      };
    }
  }
  return {
    className: color.surfaceClass,
    dotColor: color.dotColor,
  };
}

interface UntisLessonTileProps {
  subject: string;
  teacher: string;
  room: string;
  rawColor: string;
  status: 'normal' | 'cancelled' | 'substitution';
  isExam: boolean;
  hasHw: boolean;
  compact?: boolean;
}

function buildUntisLessonTile({
  subject,
  teacher,
  room,
  rawColor,
  status,
  isExam,
  hasHw,
  compact = false,
}: UntisLessonTileProps) {
  const appearance = getUntisTileAppearance(rawColor, status);
  const cancelled = status === 'cancelled';
  const sub = status === 'substitution';

  return {
    appearance,
    content: (
      <div className="flex flex-col justify-between h-full w-full min-w-0 gap-1">
        <div>
          <div className="flex items-start justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: appearance.dotColor }}
                aria-hidden="true"
              />
              <span
                className={`font-semibold leading-tight break-words ${
                  compact ? 'text-xs' : 'text-[13px]'
                } ${cancelled ? 'line-through opacity-75' : ''}`}
              >
                {subject || 'Fach wählen'}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {hasHw && (
                <BookOpen
                  className="w-3.5 h-3.5 opacity-80"
                  aria-label="Hausaufgabe hinterlegt"
                />
              )}
              {isExam && (
                <AlertCircle
                  className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300"
                  aria-label="Klassenarbeit"
                />
              )}
            </div>
          </div>

          {(cancelled || sub || isExam) && (
            <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-semibold uppercase tracking-wide">
              {cancelled && <span className="text-rose-600 dark:text-rose-300">Entfällt</span>}
              {sub && <span className="text-emerald-700 dark:text-emerald-300">Vertretung</span>}
              {isExam && <span className="text-amber-700 dark:text-amber-300">Arbeit</span>}
            </div>
          )}
        </div>

        <div className="flex items-baseline justify-between gap-2 text-[11px] opacity-85 pt-0.5">
          <span className="truncate">{teacher || 'Keine Lehrkraft'}</span>
          {room && (
            <span className="font-mono font-semibold shrink-0 tabular-nums">{room}</span>
          )}
        </div>
      </div>
    ),
  };
}

export function TimetableView({
  data,
  session,
  teacherLessonsMode = false,
  onReload,
  onNotify,
}: TimetableViewProps) {
  const [offsetWeeks, setOffsetWeeks] = useState(0);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(
    session.schoolId || data.schools[0]?.id || ''
  );
  const [selectedClassId, setSelectedClassId] = useState<string>(session.classId || '');
  const [mobileDay, setMobileDay] = useState<number>(() => {
    const d = new Date().getDay();
    return d >= 1 && d <= 5 ? d - 1 : 0;
  });
  const [mobileLayout, setMobileLayout] = useState<'day' | 'week'>('day');

  // Admin/Director lesson modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [formClassId, setFormClassId] = useState('');
  const [formDay, setFormDay] = useState(0);
  const [formTime, setFormTime] = useState(0);
  const [formSubject, setFormSubject] = useState('');
  const [formTeacher, setFormTeacher] = useState('');
  const [formRoom, setFormRoom] = useState('');
  const [formColor, setFormColor] = useState(LESSON_COLORS[0].legacyStyle);
  const [formIsExam, setFormIsExam] = useState(false);
  const [formStatus, setFormStatus] = useState<'normal' | 'cancelled' | 'substitution'>('normal');
  const [formSubTeacher, setFormSubTeacher] = useState('');
  const [formSubRoom, setFormSubRoom] = useState('');
  const [formHwId, setFormHwId] = useState('');
  const [formHwText, setFormHwText] = useState('');
  const [formHwDate, setFormHwDate] = useState('');
  const [enableSecondSubject, setEnableSecondSubject] = useState(false);
  const [form2Subject, setForm2Subject] = useState('');
  const [form2Teacher, setForm2Teacher] = useState('');
  const [form2Room, setForm2Room] = useState('');
  const [form2Color, setForm2Color] = useState(LESSON_COLORS[2].legacyStyle);
  const [saving, setSaving] = useState(false);

  // Teacher modal state
  const [teacherModalLesson, setTeacherModalLesson] = useState<Lesson | null>(null);
  const [teacherExam, setTeacherExam] = useState(false);
  const [teacherHwText, setTeacherHwText] = useState('');
  const [teacherHwDate, setTeacherHwDate] = useState('');

  // Read-only detail modal state
  const [detailLesson, setDetailLesson] = useState<Lesson | null>(null);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<Lesson | null>(null);

  const activeSchool: School | undefined = useMemo(() => {
    if (session.type !== 'admin') {
      return data.schools.find((s) => s.id === session.schoolId);
    }
    return data.schools.find((s) => s.id === selectedSchoolId) || data.schools[0];
  }, [data.schools, selectedSchoolId, session.schoolId, session.type]);

  useEffect(() => {
    if (!activeSchool) return;
    if (session.type === 'class' && session.classId) {
      setSelectedClassId(session.classId);
      return;
    }
    const exists = activeSchool.classes.some((c) => c.id === selectedClassId);
    if (!exists) {
      setSelectedClassId(activeSchool.classes[0]?.id || '');
    }
  }, [activeSchool, selectedClassId, session.classId, session.type]);

  const clampedOffset = Math.min(MAX_WEEKS_AHEAD, offsetWeeks);
  const weekKey = getWeekKey(clampedOffset);
  const weekLabel = getWeekDisplayLabel(clampedOffset);
  const weekBounds = getWeekBounds(weekKey);
  const todayWeekdayIndex = useMemo(() => {
    const d = new Date().getDay();
    return d >= 1 && d <= 5 ? d - 1 : -1;
  }, []);

  const weekEvents = useMemo(() => {
    if (!activeSchool) return [];
    return data.calendar
      .filter(
        (e) =>
          e.schoolId === activeSchool.id &&
          e.date &&
          e.date >= weekBounds.start &&
          e.date <= weekBounds.end
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [activeSchool, data.calendar, weekBounds.end, weekBounds.start]);

  const classLessons = useMemo(() => {
    if (!activeSchool || !selectedClassId) return [];
    return activeSchool.lessons.filter((l) => l.classId === selectedClassId);
  }, [activeSchool, selectedClassId]);

  const currentTeacher = useMemo(
    () => (session.type === 'teacher' ? data.teachers.find((t) => t.id === session.teacherId) : null),
    [data.teachers, session.teacherId, session.type]
  );

  const canCreateOrAdminEdit = session.type === 'admin' || session.type === 'director';
  const schoolSubjects = useMemo(
    () => getSchoolSubjects(data.schools, activeSchool?.id),
    [activeSchool?.id, data.schools]
  );
  const schoolTeachers = useMemo(
    () => data.teachers.filter((t) => t.schoolId === activeSchool?.id),
    [activeSchool?.id, data.teachers]
  );

  function openAdminLessonModal(lesson: Lesson | null, day?: number, time?: number) {
    if (!activeSchool) return;
    setEditingLesson(lesson);
    setFormClassId(lesson?.classId || selectedClassId || activeSchool.classes[0]?.id || '');
    setFormDay(lesson?.day ?? day ?? 0);
    setFormTime(lesson?.time ?? time ?? 0);
    setFormSubject(lesson?.subject || '');
    setFormTeacher(lesson?.teacher || '');
    setFormRoom(lesson?.room || '');
    setFormColor(lesson?.color || LESSON_COLORS[0].legacyStyle);

    if (lesson) {
      const ov = getLessonOverride(data.weekOverrides, lesson.id, weekKey);
      setFormIsExam(ov.isExam !== null ? ov.isExam : Boolean(lesson.isExam));
      setFormStatus((ov.status as 'normal' | 'cancelled' | 'substitution') || 'normal');
      setFormSubTeacher(ov.subTeacher || '');
      setFormSubRoom(ov.subRoom || '');
      setFormHwId(ov.homeworkId || '');
      const hw = ov.homeworkId ? data.homework.find((h) => h.id === ov.homeworkId) : null;
      setFormHwText(hw?.text || '');
      setFormHwDate(hw?.date || '');
    } else {
      setFormIsExam(false);
      setFormStatus('normal');
      setFormSubTeacher('');
      setFormSubRoom('');
      setFormHwId('');
      setFormHwText('');
      setFormHwDate('');
    }
    setEnableSecondSubject(false);
    setForm2Subject('');
    setForm2Teacher('');
    setForm2Room('');
    setForm2Color(LESSON_COLORS[2].legacyStyle);
    setEditModalOpen(true);
  }

  function handleLessonClick(lesson: Lesson) {
    if (canCreateOrAdminEdit) {
      openAdminLessonModal(lesson);
      return;
    }
    if (session.type === 'teacher') {
      const teacherSubjects = currentTeacher?.subject
        ? currentTeacher.subject.split(',').map((s) => s.trim().toLowerCase())
        : [];
      const subjectAllowed =
        teacherSubjects.length === 0 ||
        teacherSubjects.includes(lesson.subject.trim().toLowerCase());
      const owns = teacherOwnsLesson(lesson, currentTeacher);

      if (teacherLessonsMode || (owns && subjectAllowed)) {
        if (!owns) {
          onNotify(
            `Diese Stunde gehört ${lesson.teacher || 'einer anderen Lehrkraft'}. Du kannst nur eigene Stunden bearbeiten.`,
            'info'
          );
          setDetailLesson(lesson);
          return;
        }
        if (!subjectAllowed) {
          onNotify(`Das Fach ${lesson.subject} ist dir nicht zugeordnet.`, 'info');
          setDetailLesson(lesson);
          return;
        }
        const ov = getLessonOverride(data.weekOverrides, lesson.id, weekKey);
        const hw = ov.homeworkId ? data.homework.find((h) => h.id === ov.homeworkId) : null;
        setTeacherModalLesson(lesson);
        setTeacherExam(ov.isExam !== null ? ov.isExam : Boolean(lesson.isExam));
        setTeacherHwText(hw?.text || '');
        setTeacherHwDate(hw?.date || '');
        return;
      }
    }
    setDetailLesson(lesson);
  }

  async function handleSaveAdminLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSchool) return;
    if (!formSubject.trim()) {
      onNotify('Bitte ein Fach angeben.', 'error');
      return;
    }
    if (!formClassId) {
      onNotify('Bitte eine Klasse auswählen.', 'error');
      return;
    }
    if (enableSecondSubject && !form2Subject.trim()) {
      onNotify('Bitte das 2. Fach angeben oder den zweiten Blockbereich schließen.', 'error');
      return;
    }
    setSaving(true);
    try {
      let lessonId = editingLesson?.id || '';
      const row = {
        school_id: activeSchool.id,
        class_id: formClassId,
        day: formDay,
        time_index: formTime,
        subject: formSubject.trim(),
        teacher: formTeacher.trim(),
        room: formRoom.trim(),
        note: packLessonNote('', formColor, formIsExam),
      };

      if (lessonId) {
        await supabaseApi(
          `lessons?id=eq.${encodeURIComponent(lessonId)}`,
          { method: 'PATCH', body: JSON.stringify(row) },
          session.accessToken
        );
      } else {
        const inserted = await supabaseApi<{ id: string }[]>(
          'lessons',
          { method: 'POST', body: JSON.stringify(row) },
          session.accessToken
        );
        lessonId = inserted?.[0]?.id || '';
      }

      if (lessonId) {
        let homeworkId = '';
        const trimmedHw = formHwText.trim();
        if (trimmedHw) {
          const hwTitle = `${formSubject.trim()} Hausaufgabe`;
          if (formHwId) {
            await supabaseApi(
              `homework?id=eq.${encodeURIComponent(formHwId)}`,
              {
                method: 'PATCH',
                body: JSON.stringify({
                  title: hwTitle,
                  text: trimmedHw,
                  due_date: formHwDate || null,
                  class_id: formClassId,
                }),
              },
              session.accessToken
            );
            homeworkId = formHwId;
          } else {
            const res = await supabaseApi<{ id: string }[]>(
              'homework',
              {
                method: 'POST',
                body: JSON.stringify({
                  title: hwTitle,
                  text: trimmedHw,
                  due_date: formHwDate || null,
                  class_id: formClassId,
                }),
              },
              session.accessToken
            );
            homeworkId = res?.[0]?.id || '';
          }
        } else if (formHwId) {
          await supabaseApi(
            `homework?id=eq.${encodeURIComponent(formHwId)}`,
            { method: 'DELETE' },
            session.accessToken
          );
        }

        const existingOv = data.weekOverrides.find(
          (o) => o.lessonId === lessonId && o.week === weekKey
        );
        const ovPayload = {
          status: formStatus,
          sub_teacher: formStatus === 'substitution' ? formSubTeacher.trim() : '',
          sub_room: formStatus === 'substitution' ? formSubRoom.trim() : '',
          is_exam: formIsExam,
          homework_id: homeworkId || null,
        };

        if (existingOv) {
          await supabaseApi(
            `week_overrides?id=eq.${encodeURIComponent(existingOv.id)}`,
            { method: 'PATCH', body: JSON.stringify(ovPayload) },
            session.accessToken
          );
        } else if (formStatus !== 'normal' || formIsExam || homeworkId) {
          await supabaseApi(
            'week_overrides',
            {
              method: 'POST',
              body: JSON.stringify({ lesson_id: lessonId, week: weekKey, ...ovPayload }),
            },
            session.accessToken
          );
        }
      }

      if (enableSecondSubject && form2Subject.trim()) {
        await supabaseApi(
          'lessons',
          {
            method: 'POST',
            body: JSON.stringify({
              school_id: activeSchool.id,
              class_id: formClassId,
              day: formDay,
              time_index: formTime,
              subject: form2Subject.trim(),
              teacher: form2Teacher.trim(),
              room: form2Room.trim(),
              note: packLessonNote('', form2Color, false),
            }),
          },
          session.accessToken
        );
      }

      await onReload();
      setEditModalOpen(false);
      onNotify(
        enableSecondSubject ? 'Beide Stunden im Block gespeichert.' : 'Stunde gespeichert.',
        'success'
      );
    } catch (err) {
      onNotify(
        `Speichern fehlgeschlagen: ${err instanceof Error ? err.message : 'Unbekannter Fehler'}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDeleteLesson() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await supabaseApi(
        `lessons?id=eq.${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' },
        session.accessToken
      );
      await onReload();
      setDeleteTarget(null);
      setEditModalOpen(false);
      onNotify('Stunde gelöscht.', 'success');
    } catch (err) {
      onNotify(
        `Löschen fehlgeschlagen: ${err instanceof Error ? err.message : 'Unbekannter Fehler'}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTeacherLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!teacherModalLesson || !session.teacherId) return;
    setSaving(true);
    try {
      await saveTeacherLessonRpc({
        teacherId: session.teacherId,
        lessonId: teacherModalLesson.id,
        week: weekKey,
        isExam: teacherExam,
        homeworkText: teacherHwText.trim(),
        homeworkDate: teacherHwDate || null,
      });
      await onReload();
      setTeacherModalLesson(null);
      onNotify('Unterrichtsdaten gespeichert.', 'success');
    } catch (err) {
      onNotify(
        `Speichern fehlgeschlagen: ${err instanceof Error ? err.message : 'Unbekannter Fehler'}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  const activeClassObj = activeSchool?.classes.find((c) => c.id === selectedClassId);
  const currentHex = extractHexFromLessonStyle(formColor);
  const isPresetColor = LESSON_COLORS.some((c) => c.legacyStyle === formColor);
  const current2Hex = extractHexFromLessonStyle(form2Color);
  const is2PresetColor = LESSON_COLORS.some((c) => c.legacyStyle === form2Color);

  const modalSlotLessons = useMemo(() => {
    if (!activeSchool || !formClassId) return [];
    return activeSchool.lessons.filter(
      (l) => l.classId === formClassId && l.day === formDay && l.time === formTime
    );
  }, [activeSchool, formClassId, formDay, formTime]);

  const siblingInSlot = useMemo(() => {
    if (editingLesson) {
      return modalSlotLessons.find((l) => l.id !== editingLesson.id) || null;
    }
    return modalSlotLessons[0] || null;
  }, [editingLesson, modalSlotLessons]);

  const canAddSecondToBlock =
    (!editingLesson && modalSlotLessons.length < 2) ||
    (Boolean(editingLesson) && modalSlotLessons.length === 1);

  const previewTeacher =
    formStatus === 'substitution' ? formSubTeacher.trim() || formTeacher.trim() : formTeacher.trim();
  const previewRoom =
    formStatus === 'substitution' ? formSubRoom.trim() || formRoom.trim() : formRoom.trim();
  const previewTile = buildUntisLessonTile({
    subject: formSubject.trim() || 'Fach wählen',
    teacher: previewTeacher || 'Lehrkraft',
    room: previewRoom || 'Raum',
    rawColor: formColor,
    status: formStatus,
    isExam: formIsExam,
    hasHw: Boolean(formHwText.trim()),
  });

  const preview2Tile = useMemo(() => {
    if (enableSecondSubject) {
      return buildUntisLessonTile({
        subject: form2Subject.trim() || '2. Fach',
        teacher: form2Teacher.trim() || 'Lehrkraft',
        room: form2Room.trim() || 'Raum',
        rawColor: form2Color,
        status: 'normal',
        isExam: false,
        hasHw: false,
        compact: true,
      });
    }
    if (!editingLesson && siblingInSlot) {
      const ov = getLessonOverride(data.weekOverrides, siblingInSlot.id, weekKey);
      const status = (ov.status as 'normal' | 'cancelled' | 'substitution') || 'normal';
      return buildUntisLessonTile({
        subject: siblingInSlot.subject,
        teacher:
          status === 'substitution'
            ? ov.subTeacher || siblingInSlot.teacher
            : siblingInSlot.teacher,
        room:
          status === 'substitution' ? ov.subRoom || siblingInSlot.room : siblingInSlot.room,
        rawColor: siblingInSlot.color,
        status,
        isExam: ov.isExam !== null ? ov.isExam : siblingInSlot.isExam,
        hasHw: Boolean(ov.homeworkId),
        compact: true,
      });
    }
    return null;
  }, [
    data.weekOverrides,
    editingLesson,
    enableSecondSubject,
    form2Color,
    form2Room,
    form2Subject,
    form2Teacher,
    siblingInSlot,
    weekKey,
  ]);

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {teacherLessonsMode
              ? 'Hausaufgaben & Klassenarbeiten'
              : session.type === 'class'
                ? 'Mein Stundenplan'
                : 'Stundenplan'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {activeSchool?.name || 'Keine Schule'}
            {activeClassObj ? ` · Klasse ${activeClassObj.name}` : ''}
            {teacherLessonsMode
              ? ' · Klicke auf eine deiner Stunden, um Aufgaben oder Klassenarbeiten zu pflegen.'
              : canCreateOrAdminEdit
                ? ' · Klicke auf eine Stunde oder ein freies Feld zum Bearbeiten.'
                : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {session.type === 'admin' && data.schools.length > 0 && (
            <select
              aria-label="Schule auswählen"
              value={activeSchool?.id || ''}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927] text-slate-900 dark:text-slate-100"
            >
              {data.schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {session.type !== 'class' && activeSchool && activeSchool.classes.length > 0 && (
            <select
              aria-label="Klasse auswählen"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927] text-slate-900 dark:text-slate-100"
            >
              {activeSchool.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Klasse {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Week Navigation Bar (capped at max 2 weeks ahead) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOffsetWeeks((w) => w - 1)}
            aria-label="Vorherige Woche"
            className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Vorherige</span>
          </button>
          <button
            type="button"
            onClick={() => setOffsetWeeks(0)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              clampedOffset === 0
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Aktuelle Woche
          </button>
          <button
            type="button"
            onClick={() => setOffsetWeeks((w) => Math.min(MAX_WEEKS_AHEAD, w + 1))}
            disabled={clampedOffset >= MAX_WEEKS_AHEAD}
            aria-label="Nächste Woche"
            title={
              clampedOffset >= MAX_WEEKS_AHEAD
                ? 'Maximal 2 Wochen im Voraus sichtbar'
                : 'Nächste Woche'
            }
            className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:pointer-events-none"
          >
            <span className="hidden sm:inline">Nächste</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-sm font-medium text-slate-700 dark:text-slate-200 tabular-nums flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-blue-500" />
            <span>{weekLabel}</span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Max. 2 Wochen im Voraus
          </span>
          <div className="md:hidden flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setMobileLayout('day')}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg ${
                mobileLayout === 'day'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              Tag
            </button>
            <button
              type="button"
              onClick={() => setMobileLayout('week')}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg ${
                mobileLayout === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              Woche
            </button>
          </div>
        </div>
      </div>

      {/* Week Calendar Events */}
      {weekEvents.length > 0 && (
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Schulveranstaltungen in dieser Woche
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {weekEvents.map((ev) => (
              <div
                key={ev.id}
                className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatDateDE(ev.date)} · {ev.title}
                </div>
                {ev.text && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{ev.text}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!activeSchool || activeSchool.classes.length === 0 ? (
        <div className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Für diese Schule sind noch keine Klassen eingerichtet.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Day-by-Day Untis View */}
          {mobileLayout === 'day' && (
            <div className="md:hidden space-y-3">
              <div className="grid grid-cols-5 gap-1.5 p-1 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl">
                {SHORT_DAYS.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setMobileDay(idx)}
                    className={`min-h-[46px] rounded-xl text-xs font-semibold transition-colors flex flex-col items-center justify-center leading-tight ${
                      mobileDay === idx
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="text-[10px] opacity-80 font-mono tabular-nums mt-0.5">
                      {getWeekDayDateLabel(weekKey, idx)}
                    </span>
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {TIMES.map((timeStr, ti) => {
                  const lessonsAtSlot = classLessons.filter(
                    (l) => l.day === mobileDay && l.time === ti
                  );
                  return (
                    <div
                      key={timeStr}
                      className="bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex items-stretch gap-3"
                    >
                      <div className="w-16 shrink-0 flex flex-col items-center justify-center border-r border-slate-200 dark:border-slate-800 pr-2.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                          {ti + 1}. Std
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {timeStr}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                          {TIME_ENDINGS[ti]}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        {lessonsAtSlot.length === 0 ? (
                          canCreateOrAdminEdit ? (
                            <button
                              type="button"
                              onClick={() => openAdminLessonModal(null, mobileDay, ti)}
                              className="w-full min-h-[44px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400 hover:text-blue-500 hover:border-blue-500/50 flex items-center justify-center gap-1.5"
                            >
                              <Plus className="w-4 h-4" />
                              Stunde eintragen
                            </button>
                          ) : (
                            <div className="min-h-[40px] flex items-center text-xs text-slate-400">
                              Freistunde
                            </div>
                          )
                        ) : lessonsAtSlot.length >= 2 ? (
                          <div className="rounded-lg border border-slate-300/80 dark:border-slate-700 overflow-hidden grid grid-cols-2 divide-x divide-slate-300/75 dark:divide-slate-700/80">
                            {lessonsAtSlot.slice(0, 2).map((l) => {
                              const ov = getLessonOverride(data.weekOverrides, l.id, weekKey);
                              const status =
                                (ov.status as 'normal' | 'cancelled' | 'substitution') || 'normal';
                              const isExam = ov.isExam !== null ? ov.isExam : l.isExam;
                              const hasHw = Boolean(ov.homeworkId);
                              const teacher =
                                status === 'substitution' ? ov.subTeacher || l.teacher : l.teacher;
                              const room =
                                status === 'substitution' ? ov.subRoom || l.room : l.room;

                              const tile = buildUntisLessonTile({
                                subject: l.subject,
                                teacher,
                                room,
                                rawColor: l.color,
                                status,
                                isExam,
                                hasHw,
                                compact: true,
                              });
                              const splitStyle = tile.appearance.style
                                ? { backgroundColor: tile.appearance.style.backgroundColor }
                                : undefined;

                              return (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => handleLessonClick(l)}
                                  style={splitStyle}
                                  className={`w-full text-left p-2.5 border-0 rounded-none transition-all hover:brightness-105 ${tile.appearance.className} ${
                                    isExam ? 'ring-2 ring-inset ring-amber-500/80' : ''
                                  }`}
                                >
                                  {tile.content}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {lessonsAtSlot.map((l) => {
                              const ov = getLessonOverride(data.weekOverrides, l.id, weekKey);
                              const status =
                                (ov.status as 'normal' | 'cancelled' | 'substitution') || 'normal';
                              const isExam = ov.isExam !== null ? ov.isExam : l.isExam;
                              const hasHw = Boolean(ov.homeworkId);
                              const teacher =
                                status === 'substitution' ? ov.subTeacher || l.teacher : l.teacher;
                              const room =
                                status === 'substitution' ? ov.subRoom || l.room : l.room;

                              const tile = buildUntisLessonTile({
                                subject: l.subject,
                                teacher,
                                room,
                                rawColor: l.color,
                                status,
                                isExam,
                                hasHw,
                              });

                              return (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => handleLessonClick(l)}
                                  style={tile.appearance.style}
                                  className={`w-full text-left p-2.5 rounded-lg border transition-all hover:brightness-105 ${tile.appearance.className} ${
                                    isExam ? 'ring-2 ring-amber-500/75' : ''
                                  }`}
                                >
                                  {tile.content}
                                </button>
                              );
                            })}
                            {canCreateOrAdminEdit && (
                              <button
                                type="button"
                                onClick={() => openAdminLessonModal(null, mobileDay, ti)}
                                className="w-full min-h-[36px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 hover:text-blue-500 hover:border-blue-500/50 flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                2. Fach im Block hinzufügen
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Desktop & Optional Mobile Untis Matrix View */}
          <div
            className={`${
              mobileLayout === 'day' ? 'hidden md:block' : 'block'
            } bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs`}
          >
            <div className="overflow-x-auto">
              <div
                className="grid min-w-[740px]"
                style={{
                  gridTemplateColumns: '76px repeat(5, minmax(0, 1fr))',
                  gridTemplateRows: '54px repeat(8, minmax(78px, auto))',
                }}
              >
                <div className="bg-slate-50 dark:bg-[#0e1524] border-b border-r border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span>Std</span>
                  <span className="text-[10px] font-normal opacity-80">Zeit</span>
                </div>
                {DAYS.map((day, i) => {
                  const isToday = clampedOffset === 0 && todayWeekdayIndex === i;
                  return (
                    <div
                      key={day}
                      style={{ gridColumn: i + 2, gridRow: 1 }}
                      className={`border-b border-r last:border-r-0 border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center px-2 ${
                        isToday
                          ? 'bg-blue-500/10 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : 'bg-slate-50 dark:bg-[#0e1524] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="text-xs font-semibold">{day}</span>
                      <span className="text-[11px] font-mono opacity-75 tabular-nums">
                        {getWeekDayDateLabel(weekKey, i)}
                      </span>
                    </div>
                  );
                })}

                {TIMES.map((t, ti) => (
                  <div
                    key={t}
                    style={{ gridColumn: 1, gridRow: ti + 2 }}
                    className="bg-slate-50/75 dark:bg-[#0e1524]/75 border-b border-r border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center px-1.5 tabular-nums"
                  >
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {ti + 1}.
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                      {t}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 leading-tight">
                      {TIME_ENDINGS[ti]}
                    </span>
                  </div>
                ))}

                {DAYS.map((_, d) => {
                  const dayLessons = classLessons.filter((l) => l.day === d);
                  const used = new Set<number>();
                  const cells: React.ReactNode[] = [];
                  const isTodayCol = clampedOffset === 0 && todayWeekdayIndex === d;

                  for (let ti = 0; ti < TIMES.length; ti++) {
                    if (used.has(ti)) continue;
                    const at = dayLessons.filter((l) => l.time === ti);
                    if (at.length > 0) {
                      const first = at[0];
                      let span = 1;
                      if (at.length === 1) {
                        while (ti + span < TIMES.length) {
                          const next = dayLessons.filter((l) => l.time === ti + span);
                          if (
                            next.length === 1 &&
                            areLessonsMergeable(first, next[0], data.weekOverrides, weekKey)
                          ) {
                            span++;
                          } else {
                            break;
                          }
                        }
                      } else if (at.length === 2) {
                        while (ti + span < TIMES.length) {
                          const next = dayLessons.filter((l) => l.time === ti + span);
                          if (
                            next.length === 2 &&
                            ((areLessonsMergeable(at[0], next[0], data.weekOverrides, weekKey) &&
                              areLessonsMergeable(at[1], next[1], data.weekOverrides, weekKey)) ||
                              (areLessonsMergeable(at[0], next[1], data.weekOverrides, weekKey) &&
                                areLessonsMergeable(at[1], next[0], data.weekOverrides, weekKey)))
                          ) {
                            span++;
                          } else {
                            break;
                          }
                        }
                      }
                      for (let x = 0; x < span; x++) used.add(ti + x);

                      cells.push(
                        <div
                          key={`${d}-${ti}`}
                          style={{ gridColumn: d + 2, gridRow: `${ti + 2} / span ${span}` }}
                          className={`p-1.5 border-b border-r last:border-r-0 border-slate-200 dark:border-slate-800 flex gap-1 min-w-0 ${
                            isTodayCol ? 'bg-blue-500/[0.03]' : ''
                          }`}
                        >
                          {at.length >= 2 ? (
                            <div className="flex-1 min-w-0 rounded-lg border border-slate-300/80 dark:border-slate-700 overflow-hidden flex divide-x divide-slate-300/75 dark:divide-slate-700/80">
                              {at.slice(0, 2).map((l) => {
                                const ov = getLessonOverride(data.weekOverrides, l.id, weekKey);
                                const status =
                                  (ov.status as 'normal' | 'cancelled' | 'substitution') || 'normal';
                                const isExam = ov.isExam !== null ? ov.isExam : l.isExam;
                                const hasHw = Boolean(ov.homeworkId);
                                const teacher =
                                  status === 'substitution' ? ov.subTeacher || l.teacher : l.teacher;
                                const room =
                                  status === 'substitution' ? ov.subRoom || l.room : l.room;

                                const tile = buildUntisLessonTile({
                                  subject: l.subject,
                                  teacher,
                                  room,
                                  rawColor: l.color,
                                  status,
                                  isExam,
                                  hasHw,
                                  compact: true,
                                });
                                const splitStyle = tile.appearance.style
                                  ? { backgroundColor: tile.appearance.style.backgroundColor }
                                  : undefined;

                                return (
                                  <button
                                    key={l.id}
                                    type="button"
                                    onClick={() => handleLessonClick(l)}
                                    style={splitStyle}
                                    className={`flex-1 min-w-0 border-0 rounded-none px-2 py-2 text-left transition-all hover:brightness-105 ${tile.appearance.className} ${
                                      isExam ? 'ring-2 ring-inset ring-amber-500/80' : ''
                                    }`}
                                  >
                                    {tile.content}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <>
                              {at.map((l) => {
                                const ov = getLessonOverride(data.weekOverrides, l.id, weekKey);
                                const status =
                                  (ov.status as 'normal' | 'cancelled' | 'substitution') || 'normal';
                                const isExam = ov.isExam !== null ? ov.isExam : l.isExam;
                                const hasHw = Boolean(ov.homeworkId);
                                const teacher =
                                  status === 'substitution' ? ov.subTeacher || l.teacher : l.teacher;
                                const room =
                                  status === 'substitution' ? ov.subRoom || l.room : l.room;

                                const tile = buildUntisLessonTile({
                                  subject: l.subject,
                                  teacher,
                                  room,
                                  rawColor: l.color,
                                  status,
                                  isExam,
                                  hasHw,
                                });

                                return (
                                  <button
                                    key={l.id}
                                    type="button"
                                    onClick={() => handleLessonClick(l)}
                                    style={tile.appearance.style}
                                    className={`flex-1 min-w-0 rounded-lg border px-2.5 py-2 text-left transition-all hover:brightness-105 ${tile.appearance.className} ${
                                      isExam ? 'ring-2 ring-amber-500/75' : ''
                                    }`}
                                  >
                                    {tile.content}
                                  </button>
                                );
                              })}
                              {canCreateOrAdminEdit && (
                                <button
                                  type="button"
                                  onClick={() => openAdminLessonModal(null, d, ti)}
                                  aria-label={`${DAYS[d]} ${TIMES[ti]} 2. Fach im Block hinzufügen`}
                                  title="2. Fach im selben Block eintragen"
                                  className="w-7 shrink-0 rounded-lg border border-dashed border-slate-300/70 dark:border-slate-700/80 text-slate-400 hover:text-blue-500 hover:border-blue-500/50 hover:bg-blue-500/5 flex items-center justify-center transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    } else {
                      cells.push(
                        <div
                          key={`${d}-${ti}`}
                          style={{ gridColumn: d + 2, gridRow: ti + 2 }}
                          className={`border-b border-r last:border-r-0 border-slate-200 dark:border-slate-800 p-1.5 ${
                            isTodayCol ? 'bg-blue-500/[0.03]' : ''
                          }`}
                        >
                          {canCreateOrAdminEdit ? (
                            <button
                              type="button"
                              onClick={() => openAdminLessonModal(null, d, ti)}
                              aria-label={`${DAYS[d]} ${TIMES[ti]} Stunde hinzufügen`}
                              className="w-full h-full rounded-lg border border-transparent hover:border-dashed hover:border-blue-500/40 flex items-center justify-center text-slate-300 dark:text-slate-700 hover:text-blue-500 hover:bg-blue-500/5 transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          ) : null}
                        </div>
                      );
                    }
                  }
                  return cells;
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Admin / Director Edit Lesson Modal (Untis Design + Color Picker) */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={editingLesson ? 'Stunde bearbeiten' : 'Neue Stunde eintragen'}
        subtitle={`${DAYS[formDay]} · ${getWeekDayDateLabel(weekKey, formDay)} · ${formTime + 1}. Std (${TIMES[formTime]} – ${TIME_ENDINGS[formTime]})`}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveAdminLesson} className="space-y-4">
          {/* Block Switcher when 2 subjects share this slot */}
          {editingLesson && modalSlotLessons.length >= 2 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-slate-100 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 px-1.5">
                2 Fächer in diesem Block:
              </span>
              <div className="flex items-center gap-1.5">
                {modalSlotLessons.slice(0, 2).map((slotL, idx) => (
                  <button
                    key={slotL.id}
                    type="button"
                    onClick={() => openAdminLessonModal(slotL)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      editingLesson.id === slotL.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-[#111927] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {idx + 1}. {slotL.subject}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Untis Card Preview (Single or Combined 2-Subject Block) */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
              <span>
                {preview2Tile ? 'Untis-Doppelblock Vorschau (2 Fächer)' : 'Untis-Kachel Vorschau'}
              </span>
              <span className="font-mono tabular-nums">
                {activeSchool?.classes.find((c) => c.id === formClassId)?.name
                  ? `Klasse ${activeSchool?.classes.find((c) => c.id === formClassId)?.name}`
                  : ''}
              </span>
            </div>
            {preview2Tile ? (
              <div className="max-w-[360px] rounded-lg border border-slate-300/80 dark:border-slate-700 overflow-hidden grid grid-cols-2 divide-x divide-slate-300/75 dark:divide-slate-700/80 min-h-[76px]">
                {!editingLesson && siblingInSlot ? (
                  <>
                    <div
                      style={
                        preview2Tile.appearance.style
                          ? { backgroundColor: preview2Tile.appearance.style.backgroundColor }
                          : undefined
                      }
                      className={`px-2.5 py-2 flex ${preview2Tile.appearance.className}`}
                    >
                      {preview2Tile.content}
                    </div>
                    <div
                      style={
                        previewTile.appearance.style
                          ? { backgroundColor: previewTile.appearance.style.backgroundColor }
                          : undefined
                      }
                      className={`px-2.5 py-2 flex ${previewTile.appearance.className} ${
                        formIsExam ? 'ring-2 ring-inset ring-amber-500/80' : ''
                      }`}
                    >
                      {previewTile.content}
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      style={
                        previewTile.appearance.style
                          ? { backgroundColor: previewTile.appearance.style.backgroundColor }
                          : undefined
                      }
                      className={`px-2.5 py-2 flex ${previewTile.appearance.className} ${
                        formIsExam ? 'ring-2 ring-inset ring-amber-500/80' : ''
                      }`}
                    >
                      {previewTile.content}
                    </div>
                    <div
                      style={
                        preview2Tile.appearance.style
                          ? { backgroundColor: preview2Tile.appearance.style.backgroundColor }
                          : undefined
                      }
                      className={`px-2.5 py-2 flex ${preview2Tile.appearance.className}`}
                    >
                      {preview2Tile.content}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="max-w-[260px]">
                <div
                  style={previewTile.appearance.style}
                  className={`rounded-lg border px-3 py-2.5 min-h-[72px] flex ${previewTile.appearance.className} ${
                    formIsExam ? 'ring-2 ring-amber-500/75' : ''
                  }`}
                >
                  {previewTile.content}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Klasse
              </label>
              <select
                value={formClassId}
                onChange={(e) => setFormClassId(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {(activeSchool?.classes || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Tag
              </label>
              <select
                value={formDay}
                onChange={(e) => setFormDay(Number(e.target.value))}
                className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d} ({getWeekDayDateLabel(weekKey, i)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Stunde
              </label>
              <select
                value={formTime}
                onChange={(e) => setFormTime(Number(e.target.value))}
                className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              >
                {TIMES.map((t, i) => (
                  <option key={t} value={i}>
                    {i + 1}. Std · {t} – {TIME_ENDINGS[i]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Fach
              </label>
              <input
                type="text"
                list="nexora-subjects-list"
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                placeholder="z. B. Mathematik"
                className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
              <datalist id="nexora-subjects-list">
                {schoolSubjects.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Lehrkraft
              </label>
              <input
                type="text"
                list="nexora-teachers-list"
                value={formTeacher}
                onChange={(e) => setFormTeacher(e.target.value)}
                placeholder="z. B. Frau Müller"
                className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
              <datalist id="nexora-teachers-list">
                {schoolTeachers.map((t) => (
                  <option key={t.id} value={t.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Raum
              </label>
              <input
                type="text"
                value={formRoom}
                onChange={(e) => setFormRoom(e.target.value)}
                placeholder="z. B. R204"
                className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
          </div>

          {/* Untis Color Selector + Custom Color Picker */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                <span>Stundenfarbe (Untis)</span>
              </label>
              <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                {currentHex}
                {!isPresetColor ? ' · Eigene Farbe' : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {LESSON_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFormColor(c.legacyStyle)}
                  title={c.label}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 transition-all ${
                    formColor === c.legacyStyle
                      ? 'border-blue-500 ring-2 ring-blue-500/30 font-semibold bg-blue-500/5'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                    style={{ backgroundColor: c.dotColor }}
                  />
                  <span>{c.label.split(' ')[0]}</span>
                </button>
              ))}

              <label
                className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition-all ${
                  !isPresetColor
                    ? 'border-blue-500 ring-2 ring-blue-500/30 font-semibold bg-blue-500/5'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <input
                  type="color"
                  aria-label="Eigene Stundenfarbe wählen"
                  value={currentHex}
                  onChange={(e) => setFormColor(buildCustomLessonStyle(e.target.value))}
                  className="w-5 h-5 rounded border-0 bg-transparent p-0 cursor-pointer"
                />
                <span>Eigene Farbe</span>
              </label>
            </div>
          </div>

          {/* Optional 2nd Parallel Subject in the Same Block */}
          {canAddSecondToBlock && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              {!enableSecondSubject ? (
                <button
                  type="button"
                  onClick={() => setEnableSecondSubject(true)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500/60 hover:bg-blue-500/5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center gap-2 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>2. Fach im selben Block eintragen (z. B. Kurs / Religion &amp; Ethik)</span>
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      2. Fach im selben Block
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEnableSecondSubject(false);
                        setForm2Subject('');
                        setForm2Teacher('');
                        setForm2Room('');
                      }}
                      className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      Entfernen
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        2. Fach
                      </label>
                      <input
                        type="text"
                        list="nexora-subjects-list"
                        value={form2Subject}
                        onChange={(e) => setForm2Subject(e.target.value)}
                        placeholder="z. B. Ethik"
                        className="w-full px-3 py-2 min-h-[40px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        2. Lehrkraft
                      </label>
                      <input
                        type="text"
                        list="nexora-teachers-list"
                        value={form2Teacher}
                        onChange={(e) => setForm2Teacher(e.target.value)}
                        placeholder="z. B. Herr Klein"
                        className="w-full px-3 py-2 min-h-[40px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        2. Raum
                      </label>
                      <input
                        type="text"
                        value={form2Room}
                        onChange={(e) => setForm2Room(e.target.value)}
                        placeholder="z. B. R108"
                        className="w-full px-3 py-2 min-h-[40px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111927]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {LESSON_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setForm2Color(c.legacyStyle)}
                        title={c.label}
                        aria-label={`Farbe ${c.label} für 2. Fach`}
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all ${
                          form2Color === c.legacyStyle
                            ? 'border-blue-500 ring-2 ring-blue-500/30'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-[3px]"
                          style={{ backgroundColor: c.dotColor }}
                        />
                      </button>
                    ))}
                    <label className="min-h-[28px] px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] flex items-center gap-1.5 cursor-pointer bg-white dark:bg-[#111927]">
                      <input
                        type="color"
                        aria-label="Eigene Farbe für 2. Fach wählen"
                        value={current2Hex}
                        onChange={(e) => setForm2Color(buildCustomLessonStyle(e.target.value))}
                        className="w-4 h-4 rounded border-0 bg-transparent p-0 cursor-pointer"
                      />
                      <span className={!is2PresetColor ? 'font-semibold text-blue-500' : ''}>
                        {current2Hex}
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Segmented Status Control + Exam Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Status für Woche {weekKey}
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
                {(
                  [
                    { id: 'normal', label: 'Regulär' },
                    { id: 'cancelled', label: 'Entfällt' },
                    { id: 'substitution', label: 'Vertretung' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormStatus(item.id)}
                    className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      formStatus === item.id
                        ? item.id === 'cancelled'
                          ? 'bg-rose-600 text-white'
                          : item.id === 'substitution'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2.5 min-h-[42px] cursor-pointer text-sm font-medium">
                <input
                  type="checkbox"
                  checked={formIsExam}
                  onChange={(e) => setFormIsExam(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600"
                />
                <span>Als Klassenarbeit markieren</span>
              </label>
            </div>
          </div>

          {formStatus === 'substitution' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Vertretungs-Lehrkraft
                </label>
                <input
                  type="text"
                  list="nexora-teachers-list"
                  value={formSubTeacher}
                  onChange={(e) => setFormSubTeacher(e.target.value)}
                  placeholder="z. B. Herr Weber"
                  className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Vertretungs-Raum
                </label>
                <input
                  type="text"
                  value={formSubRoom}
                  onChange={(e) => setFormSubRoom(e.target.value)}
                  placeholder="z. B. R105"
                  className="w-full px-3 py-2.5 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
                />
              </div>
            </div>
          )}

          {/* Weekly Homework */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Hausaufgabe für Woche {weekKey}
            </div>
            <textarea
              rows={2}
              value={formHwText}
              onChange={(e) => setFormHwText(e.target.value)}
              placeholder="z. B. S. 42 Nr. 1–4"
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
            />
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Fällig am
              </label>
              <input
                type="date"
                value={formHwDate}
                onChange={(e) => setFormHwDate(e.target.value)}
                className="w-full sm:w-56 px-3 py-2 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              {editingLesson && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(editingLesson)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  Löschen
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {saving ? 'Speichere…' : 'Speichern'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Teacher Lesson Edit Modal */}
      <Modal
        open={Boolean(teacherModalLesson)}
        onClose={() => setTeacherModalLesson(null)}
        title={teacherModalLesson ? `Stunde: ${teacherModalLesson.subject}` : ''}
        subtitle={`Woche ${weekKey}`}
      >
        {teacherModalLesson && (
          <form onSubmit={handleSaveTeacherLesson} className="space-y-4">
            <div className="text-sm text-slate-600 dark:text-slate-300 flex flex-wrap gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span>
                Klasse{' '}
                {activeSchool?.classes.find((c) => c.id === teacherModalLesson.classId)?.name || '—'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{teacherModalLesson.teacher}</span>
              {teacherModalLesson.room && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Raum {teacherModalLesson.room}</span>
                </>
              )}
            </div>

            <label className="flex items-center gap-2.5 min-h-[42px] cursor-pointer text-sm font-medium">
              <input
                type="checkbox"
                checked={teacherExam}
                onChange={(e) => setTeacherExam(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600"
              />
              <span>Als Klassenarbeit markieren (für diese Woche)</span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Hausaufgabe für diese Woche
              </label>
              <textarea
                rows={3}
                value={teacherHwText}
                onChange={(e) => setTeacherHwText(e.target.value)}
                placeholder="z. B. S. 42 Nr. 5"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Fällig am
              </label>
              <input
                type="date"
                value={teacherHwDate}
                onChange={(e) => setTeacherHwDate(e.target.value)}
                className="w-full sm:w-56 px-3.5 py-2 min-h-[42px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e]"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setTeacherModalLesson(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {saving ? 'Speichere…' : 'Speichern'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Student / Read-only Detail Modal */}
      <Modal
        open={Boolean(detailLesson)}
        onClose={() => setDetailLesson(null)}
        title={detailLesson?.subject || ''}
        subtitle={`Details für Woche ${weekKey}`}
      >
        {detailLesson &&
          (() => {
            const ov = getLessonOverride(data.weekOverrides, detailLesson.id, weekKey);
            const teacher =
              (ov.status === 'substitution' ? ov.subTeacher : '') || detailLesson.teacher;
            const room = (ov.status === 'substitution' ? ov.subRoom : '') || detailLesson.room;
            const isExam = ov.isExam !== null ? ov.isExam : detailLesson.isExam;
            const hw = ov.homeworkId ? data.homework.find((h) => h.id === ov.homeworkId) : null;

            return (
              <div className="space-y-4">
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-slate-500 flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Status
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        ov.status === 'cancelled'
                          ? 'text-rose-600 dark:text-rose-400'
                          : ov.status === 'substitution'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {ov.status === 'cancelled'
                        ? 'Stunde entfällt'
                        : ov.status === 'substitution'
                          ? 'Vertretungsstunde'
                          : 'Regulärer Unterricht'}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-slate-500 flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Lehrkraft
                    </span>
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {teacher || '—'}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-slate-500 flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      Raum
                    </span>
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {room || '—'}
                    </span>
                  </div>
                </div>

                {isExam && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-amber-800 dark:text-amber-300 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>In dieser Woche ist eine Klassenarbeit eingetragen.</span>
                  </div>
                )}

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-500 mb-1">
                    Hausaufgabe dieser Woche
                  </div>
                  <p className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                    {hw
                      ? `${hw.text}${hw.date ? ` · Fällig am ${formatDateDE(hw.date)}` : ''}`
                      : 'Keine Hausaufgabe für diese Stunde eingetragen.'}
                  </p>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setDetailLesson(null)}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                  >
                    Schließen
                  </button>
                </div>
              </div>
            );
          })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Stunde löschen"
        message={`Möchtest du die Stunde „${deleteTarget?.subject || ''}“ wirklich dauerhaft aus dem Stundenplan entfernen?`}
        confirmLabel="Stunde löschen"
        loading={saving}
        onConfirm={handleConfirmDeleteLesson}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
