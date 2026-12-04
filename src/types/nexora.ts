export type RoleType = 'admin' | 'director' | 'teacher' | 'class';

export type PageId =
  | 'dashboard'
  | 'analytics'
  | 'users'
  | 'timetable'
  | 'schools'
  | 'classbook'
  | 'attendance_reports'
  | 'homework'
  | 'messages'
  | 'calendar'
  | 'announcements'
  | 'teacher_lessons'
  | 'reported_problems'
  | 'report_problem'
  | 'updates'
  | 'updates_admin';

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  username: string;
}

export interface Lesson {
  id: string;
  schoolId: string;
  classId: string;
  day: number;
  time: number;
  subject: string;
  teacher: string;
  room: string;
  note: string;
  color: string;
  isExam: boolean;
}

export interface School {
  id: string;
  name: string;
  city: string;
  bundesland?: string;
  announcements: string[];
  classes: SchoolClass[];
  lessons: Lesson[];
}

export interface WeekOverride {
  id: string;
  lessonId: string;
  week: string;
  status: 'normal' | 'cancelled' | 'substitution' | string;
  subTeacher: string;
  subRoom: string;
  note: string;
  isExam: boolean | null;
  homeworkId: string;
}

export interface HomeworkItem {
  id: string;
  title: string;
  text: string;
  date: string;
  classId: string;
  schoolId: string;
  className: string;
}

export interface MessageItem {
  id: string;
  title: string;
  text: string;
  date: string;
  schoolId: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  text: string;
  schoolId: string;
}

export interface Teacher {
  id: string;
  schoolId: string;
  name: string;
  username: string;
  subject: string;
}

export interface Student {
  id: string;
  schoolId: string;
  classId: string;
  name: string;
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  classId: string;
  studentName: string;
  date: string;
  timeIndex: number;
  status: 'present' | 'unexcused' | 'excused' | 'late' | string;
  lateMinutes: number;
  note: string;
}

export interface GradeRecord {
  id: string;
  schoolId: string;
  classId: string;
  studentName: string;
  subject: string;
  gradeType: string;
  gradeValue: string;
}

export interface ClassbookEntry {
  id: string;
  schoolId: string;
  classId: string;
  studentName: string;
  entryType: 'incident' | 'positive' | 'note' | string;
  title: string;
  description: string;
  date: string;
  author: string;
  createdAt: string;
}

export interface ProblemReport {
  id: string;
  schoolId: string;
  reporterType: string;
  reporterName: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
}

export interface NexoraUpdate {
  id: string;
  title: string;
  description: string;
  createdBy: string;
  createdAt: string;
}

export interface SchoolDirector {
  id: string;
  displayName: string;
  schoolId: string;
  createdAt: string;
}

export interface NexoraData {
  schools: School[];
  weekOverrides: WeekOverride[];
  homework: HomeworkItem[];
  messages: MessageItem[];
  calendar: CalendarEvent[];
  teachers: Teacher[];
  students: Student[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  classbookEntries: ClassbookEntry[];
  problemReports: ProblemReport[];
  updates: NexoraUpdate[];
  directors: SchoolDirector[];
  classbookLoadError: string;
}

export interface Session {
  type: RoleType;
  accessToken?: string;
  refreshToken?: string;
  userId?: string;
  email?: string;
  schoolId?: string;
  classId?: string;
  teacherId?: string;
  teacherName?: string;
  schoolDirectorId?: string;
  name?: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'info' | 'success' | 'error';
}
