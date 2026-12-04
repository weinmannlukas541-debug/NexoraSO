import type {
  AttendanceRecord,
  CalendarEvent,
  ClassbookEntry,
  GradeRecord,
  HomeworkItem,
  MessageItem,
  NexoraData,
  NexoraUpdate,
  ProblemReport,
  School,
  SchoolClass,
  SchoolDirector,
  Session,
  Student,
  Teacher,
  WeekOverride,
} from '../types/nexora';
import { getWeekKey, parseLessonMeta } from '../utils/format';

export const SUPABASE_URL = 'https://ngbxvudichaooqxhjvei.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_Iuni12vkgScCnAvrteXBwg_KrnOxYAr';

export async function supabaseApi<T = unknown>(
  path: string,
  options: RequestInit = {},
  accessToken?: string
): Promise<T> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    Authorization: 'Bearer ' + (accessToken || SUPABASE_KEY),
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
    ...((options.headers as Record<string, string>) || {}),
  };

  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText || `HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return [] as unknown as T;
  }

  return (await response.json()) as T;
}

export async function loginAdmin(email: string, password: string): Promise<Session> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const auth = await res.json();
  if (!res.ok || !auth.access_token) {
    throw new Error(auth.error_description || auth.msg || 'Anmeldung fehlgeschlagen.');
  }

  const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_untas_admin`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${auth.access_token}`,
      'Content-Type': 'application/json',
    },
  });
  const isAdmin = await rpcRes.json();
  if (!rpcRes.ok || isAdmin !== true) {
    throw new Error('Keine Admin-Berechtigung.');
  }

  return {
    type: 'admin',
    accessToken: auth.access_token,
    refreshToken: auth.refresh_token,
    userId: auth.user?.id,
    email,
  };
}

export async function loginDirector(name: string, password: string): Promise<Session> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/school-director-auth`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'login', name, password }),
  });
  const json = await res.json();
  if (!res.ok || !json.access_token || !json.school_id) {
    throw new Error(json.error || 'Direktor-Anmeldung fehlgeschlagen.');
  }
  return {
    type: 'director',
    schoolId: json.school_id,
    schoolDirectorId: json.director_id,
    name: json.name,
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
  };
}

export async function loginSchoolUser(
  schoolId: string,
  username: string,
  password: string
): Promise<Session> {
  const teacherRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/login_teacher`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_school_id: schoolId,
      p_username: username,
      p_password: password,
    }),
  });
  const teacherRows = await teacherRes.json();
  if (teacherRes.ok && Array.isArray(teacherRows) && teacherRows.length > 0) {
    return {
      type: 'teacher',
      schoolId,
      teacherId: teacherRows[0].id,
      teacherName: teacherRows[0].name,
    };
  }

  const classRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/login_class`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_school_id: schoolId,
      p_username: username,
      p_password: password,
    }),
  });
  const classRows = await classRes.json();
  if (!classRes.ok || !Array.isArray(classRows) || classRows.length === 0) {
    throw new Error('Benutzername oder Passwort falsch.');
  }

  return {
    type: 'class',
    schoolId,
    classId: classRows[0].id,
  };
}

export async function saveTeacherLessonRpc(params: {
  teacherId: string;
  lessonId: string;
  week: string;
  isExam: boolean;
  homeworkText: string;
  homeworkDate: string | null;
}): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/teacher_save_lesson`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_teacher_id: params.teacherId,
      p_lesson_id: params.lessonId,
      p_week: params.week,
      p_is_exam: params.isExam,
      p_homework_text: params.homeworkText,
      p_homework_date: params.homeworkDate,
    }),
  });
  const raw = await res.text();
  if (!res.ok) {
    let detail = raw;
    try {
      const parsed = JSON.parse(raw);
      detail = parsed?.message || parsed?.error_description || parsed?.hint || raw;
    } catch {
      // keep raw
    }
    throw new Error(detail || 'Fehler beim Speichern der Lehrerstunde.');
  }
}

export async function createDirectorAccount(
  accessToken: string,
  schoolId: string,
  name: string,
  password: string
): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/school-director-auth`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'create', school_id: schoolId, name, password }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Direktor konnte nicht erstellt werden.');
  }
}

export async function deleteDirectorAccount(accessToken: string, directorId: string): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/school-director-auth`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'delete', director_id: directorId }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Direktor-Konto konnte nicht gelöscht werden.');
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function loadAllData(session: Session | null): Promise<NexoraData> {
  const token = session?.accessToken;
  let classbookLoadError = '';

  const [
    schoolsRaw,
    classesRaw,
    lessonsRaw,
    overridesRaw,
    homeworkRaw,
    messagesRaw,
    calendarRaw,
    teachersRaw,
    studentsRaw,
    attendanceRaw,
    gradesRaw,
    classbookResult,
    problemReportsRaw,
    updatesRaw,
    directorsRaw,
  ] = await Promise.all([
    supabaseApi<any[]>('schools?select=*', {}, token),
    supabaseApi<any[]>('classes?select=id,school_id,name,username', {}, token),
    supabaseApi<any[]>('lessons?select=*', {}, token),
    supabaseApi<any[]>('week_overrides?select=*', {}, token),
    supabaseApi<any[]>('homework?select=*', {}, token),
    supabaseApi<any[]>('messages?select=*&order=created_at.desc', {}, token).catch(() =>
      supabaseApi<any[]>('messages?select=*', {}, token)
    ),
    supabaseApi<any[]>('calendar?select=*', {}, token),
    supabaseApi<any[]>('teachers?select=*', {}, token),
    supabaseApi<any[]>('students?select=*', {}, token).catch(() => []),
    supabaseApi<any[]>('attendance?select=*', {}, token).catch(() => []),
    supabaseApi<any[]>('grades?select=*', {}, token).catch(() => []),
    supabaseApi<any[]>('classbook_entries?select=*&order=created_at.desc', {}, token)
      .then((rows) => ({ rows }))
      .catch((error: Error) => {
        classbookLoadError = String(error?.message || error || 'Unbekannter Supabase-Fehler');
        return { rows: [] as any[] };
      }),
    supabaseApi<any[]>('problem_reports?select=*&order=created_at.desc', {}, token).catch(() => []),
    supabaseApi<any[]>('nexora_updates?select=*&order=created_at.desc', {}, token).catch(() => []),
    session?.type === 'admin'
      ? supabaseApi<any[]>(
          'school_directors?select=id,display_name,school_id,created_at&order=created_at.desc',
          {},
          token
        ).catch(() => [])
      : Promise.resolve([]),
  ]);

  const schools: School[] = (schoolsRaw || []).map((s) => {
    const parsedMeta = parseSchoolAnnouncements(s.announcements);
    return {
      id: s.id,
      name: s.name,
      city: s.city || '',
      bundesland:
        (typeof s.bundesland === 'string' && s.bundesland.trim()) || parsedMeta.bundesland || '',
      announcements: parsedMeta.announcements,
      classes: (classesRaw || [])
      .filter((c) => c.school_id === s.id)
      .map(
        (c): SchoolClass => ({
          id: c.id,
          schoolId: c.school_id,
          name: c.name,
          username: c.username,
        })
      ),
    lessons: (lessonsRaw || [])
      .filter((l) => l.school_id === s.id)
      .map((l) => {
        const meta = parseLessonMeta(l.note || '');
        return {
          id: l.id,
          schoolId: l.school_id,
          classId: l.class_id,
          day: l.day,
          time: l.time_index,
          subject: l.subject,
          teacher: l.teacher || '',
          room: l.room || '',
          note: meta.note,
          color: meta.color,
          isExam: meta.isExam || false,
        };
      }),
    };
  });

  const weekOverrides: WeekOverride[] = (overridesRaw || []).map((o) => ({
    id: o.id,
    lessonId: o.lesson_id,
    week: o.week,
    status: o.status || 'normal',
    subTeacher: o.sub_teacher || '',
    subRoom: o.sub_room || '',
    note: o.note || '',
    isExam: o.is_exam ?? null,
    homeworkId: o.homework_id || '',
  }));

  const homework: HomeworkItem[] = (homeworkRaw || []).map((h) => {
    const cls = (classesRaw || []).find((c) => c.id === h.class_id);
    return {
      id: h.id,
      title: h.title,
      text: h.text || '',
      date: h.due_date || '',
      classId: h.class_id || '',
      schoolId: cls?.school_id || '',
      className: cls?.name || 'Alle',
    };
  });

  const messages: MessageItem[] = (messagesRaw || []).map((m) => ({
    id: m.id,
    title: m.title,
    text: m.text || '',
    date: m.created_at || '',
    schoolId: m.school_id || '',
  }));

  const calendar: CalendarEvent[] = (calendarRaw || []).map((e) => ({
    id: e.id,
    title: e.title,
    date: e.event_date || '',
    text: e.text || '',
    schoolId: e.school_id || '',
  }));

  const teachers: Teacher[] = (teachersRaw || []).map((t) => ({
    id: t.id,
    schoolId: t.school_id,
    name: t.name,
    username: t.username,
    subject: t.subject || '',
  }));

  const students: Student[] = (studentsRaw || []).map((st) => ({
    id: st.id,
    schoolId: st.school_id,
    classId: st.class_id,
    name: st.name,
  }));

  const attendance: AttendanceRecord[] = (attendanceRaw || []).map((a) => ({
    id: a.id,
    schoolId: a.school_id,
    classId: a.class_id,
    studentName: a.student_name,
    date: a.date,
    timeIndex: a.time_index,
    status: a.status,
    lateMinutes: a.late_minutes || 0,
    note: a.note || '',
  }));

  const grades: GradeRecord[] = (gradesRaw || []).map((g) => ({
    id: g.id,
    schoolId: g.school_id,
    classId: g.class_id,
    studentName: g.student_name,
    subject: g.subject,
    gradeType: g.grade_type || 'Leistungsnachweis',
    gradeValue: g.grade_value,
  }));

  const classbookEntries: ClassbookEntry[] = (classbookResult.rows || []).map((e) => ({
    id: e.id,
    schoolId: e.school_id,
    classId: e.class_id,
    studentName: e.student_name,
    entryType: e.entry_type,
    title: e.title,
    description: e.description,
    date: e.entry_date,
    author: e.author || '',
    createdAt: e.created_at,
  }));

  const problemReports: ProblemReport[] = (problemReportsRaw || []).map((r) => ({
    id: r.id,
    schoolId: r.school_id || '',
    reporterType: r.reporter_type || 'Unbekannt',
    reporterName: r.reporter_name || '',
    title: r.title || '',
    description: r.description || '',
    status: r.status || 'offen',
    createdAt: r.created_at || '',
  }));

  const updates: NexoraUpdate[] = (updatesRaw || []).map((u) => ({
    id: u.id,
    title: u.title || 'Update',
    description: u.description || '',
    createdBy: u.created_by || 'Administrator',
    createdAt: u.created_at || '',
  }));

  const directors: SchoolDirector[] = (directorsRaw || []).map((d) => ({
    id: d.id,
    displayName: d.display_name,
    schoolId: d.school_id,
    createdAt: d.created_at || '',
  }));

  return {
    schools,
    weekOverrides,
    homework,
    messages,
    calendar,
    teachers,
    students,
    attendance,
    grades,
    classbookEntries,
    problemReports,
    updates,
    directors,
    classbookLoadError,
  };
}

export async function cleanupExpiredWeekOverrides(
  session: Session | null,
  schools: School[],
  weekOverrides: WeekOverride[]
): Promise<number> {
  if (!session || (session.type !== 'admin' && session.type !== 'director')) {
    return 0;
  }
  if (!session.accessToken || weekOverrides.length === 0) {
    return 0;
  }

  // Rolling 2-week window: weeks 2 or more weeks in the past (e.g. Week 3 relative to Dec 15) are purged
  const cutoffWeek = getWeekKey(-2);

  let allowedLessonIds: Set<string> | null = null;
  if (session.type === 'director') {
    const school = schools.find((s) => s.id === session.schoolId);
    allowedLessonIds = new Set((school?.lessons || []).map((l) => l.id));
  }

  const expiredOverrides = weekOverrides.filter((o) => {
    if (!o.id || !o.week || o.week > cutoffWeek) return false;
    if (allowedLessonIds && !allowedLessonIds.has(o.lessonId)) return false;
    return true;
  });

  if (expiredOverrides.length === 0) {
    return 0;
  }

  const expiredIdSet = new Set(expiredOverrides.map((o) => o.id));
  const candidateHomeworkIds = Array.from(
    new Set(expiredOverrides.map((o) => o.homeworkId).filter(Boolean))
  );

  // Only delete homework entries that are no longer referenced by any active/remaining override
  const stillReferencedHwIds = new Set(
    weekOverrides
      .filter((o) => !expiredIdSet.has(o.id) && Boolean(o.homeworkId))
      .map((o) => o.homeworkId)
  );
  const orphanedHomeworkIds = candidateHomeworkIds.filter((id) => !stillReferencedHwIds.has(id));

  let deletedCount = 0;
  const chunkSize = 50;

  try {
    const expiredIds = Array.from(expiredIdSet);
    for (let i = 0; i < expiredIds.length; i += chunkSize) {
      const chunk = expiredIds.slice(i, i + chunkSize).map((id) => encodeURIComponent(id));
      await supabaseApi(
        `week_overrides?id=in.(${chunk.join(',')})`,
        { method: 'DELETE' },
        session.accessToken
      );
      deletedCount += chunk.length;
    }

    for (let i = 0; i < orphanedHomeworkIds.length; i += chunkSize) {
      const chunk = orphanedHomeworkIds.slice(i, i + chunkSize).map((id) => encodeURIComponent(id));
      await supabaseApi(
        `homework?id=in.(${chunk.join(',')})`,
        { method: 'DELETE' },
        session.accessToken
      ).catch(() => {
        // ignore if homework row is already deleted or referenced elsewhere
      });
    }
  } catch {
    return deletedCount;
  }

  return deletedCount;
}

const SCHOOL_META_PREFIX = '__NEXORA_SCHOOL_META__';

export function parseSchoolAnnouncements(rawAnnouncements: unknown): {
  announcements: string[];
  bundesland: string;
} {
  const list = Array.isArray(rawAnnouncements)
    ? rawAnnouncements.map((item) => String(item ?? ''))
    : [];
  const visible: string[] = [];
  let bundesland = '';

  for (const entry of list) {
    if (entry.startsWith(SCHOOL_META_PREFIX)) {
      try {
        const meta = JSON.parse(entry.slice(SCHOOL_META_PREFIX.length));
        if (typeof meta?.bundesland === 'string') {
          bundesland = meta.bundesland;
        }
      } catch {
        // ignore malformed metadata entry
      }
    } else if (entry) {
      visible.push(entry);
    }
  }

  return { announcements: visible, bundesland };
}

export function packSchoolAnnouncements(announcements: string[], bundesland?: string): string[] {
  const clean = (announcements || []).filter((a) => !String(a).startsWith(SCHOOL_META_PREFIX));
  const code = String(bundesland || '').trim().toUpperCase();
  if (!code) return clean;
  return [`${SCHOOL_META_PREFIX}${JSON.stringify({ bundesland: code })}`, ...clean];
}

export async function saveSchoolRecord(params: {
  id?: string;
  name: string;
  city: string;
  bundesland: string;
  existingAnnouncements?: string[];
  accessToken?: string;
}): Promise<void> {
  const cleanName = params.name.trim();
  const cleanCity = params.city.trim();
  const cleanState = params.bundesland.trim().toUpperCase();
  const cleanAnnouncements = (params.existingAnnouncements || []).filter(
    (a) => !String(a).startsWith(SCHOOL_META_PREFIX)
  );

  try {
    if (params.id) {
      await supabaseApi(
        `schools?id=eq.${encodeURIComponent(params.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: cleanName,
            city: cleanCity,
            bundesland: cleanState || null,
            announcements: cleanAnnouncements,
          }),
        },
        params.accessToken
      );
    } else {
      await supabaseApi(
        'schools',
        {
          method: 'POST',
          body: JSON.stringify({
            name: cleanName,
            city: cleanCity,
            bundesland: cleanState || null,
            announcements: [],
          }),
        },
        params.accessToken
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    const missingColumn =
      msg.includes('PGRST204') || msg.includes('42703') || msg.toLowerCase().includes('bundesland');
    if (!missingColumn) {
      throw err;
    }

    const packedAnnouncements = packSchoolAnnouncements(cleanAnnouncements, cleanState);
    if (params.id) {
      await supabaseApi(
        `schools?id=eq.${encodeURIComponent(params.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: cleanName,
            city: cleanCity,
            announcements: packedAnnouncements,
          }),
        },
        params.accessToken
      );
    } else {
      await supabaseApi(
        'schools',
        {
          method: 'POST',
          body: JSON.stringify({
            name: cleanName,
            city: cleanCity,
            announcements: packedAnnouncements,
          }),
        },
        params.accessToken
      );
    }
  }
}

export async function saveSchoolAnnouncements(
  school: School,
  nextAnnouncements: string[],
  accessToken?: string
): Promise<void> {
  const payload = packSchoolAnnouncements(nextAnnouncements, school.bundesland);
  await supabaseApi(
    `schools?id=eq.${encodeURIComponent(school.id)}`,
    { method: 'PATCH', body: JSON.stringify({ announcements: payload }) },
    accessToken
  );
}


