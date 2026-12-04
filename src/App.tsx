import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { NexoraData, PageId, Session, ToastMessage } from './types/nexora';
import { cleanupExpiredWeekOverrides, loadAllData } from './services/supabase';
import { LoginView } from './components/auth/LoginView';
import { AppShell, getNavItemsForRole } from './components/layout/AppShell';
import { ToastStack } from './components/ui/Toast';
import { SnowfallOverlay } from './components/ui/SnowfallOverlay';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { UserManagement } from './components/users/UserManagement';
import { TimetableView } from './components/timetable/TimetableView';
import { ClassbookView } from './components/classbook/ClassbookView';
import {
  AnnouncementsView,
  AttendanceReportsView,
  CalendarView,
  HomeworkView,
  MessagesView,
  ReportProblemView,
  ReportedProblemsView,
  SchoolsView,
  UpdatesView,
} from './components/modules/CommunicationViews';

const EMPTY_DATA: NexoraData = {
  schools: [],
  weekOverrides: [],
  homework: [],
  messages: [],
  calendar: [],
  teachers: [],
  students: [],
  attendance: [],
  grades: [],
  classbookEntries: [],
  problemReports: [],
  updates: [],
  directors: [],
  classbookLoadError: '',
};

const THEME_STORAGE_KEY = 'nexora_theme_v1';
const FESTIVE_STORAGE_KEY = 'nexora_festive_v1';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [festive, setFestive] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(FESTIVE_STORAGE_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  });

  const [data, setData] = useState<NexoraData>(EMPTY_DATA);
  const [session, setSession] = useState<Session | null>(null);
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;
  const cleanedSessionRef = useRef<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (festive) {
      root.classList.add('festive');
    } else {
      root.classList.remove('festive');
    }
    try {
      localStorage.setItem(FESTIVE_STORAGE_KEY, String(festive));
    } catch {
      // ignore storage failure
    }
  }, [festive]);

  const notify = useCallback(
    (text: string, variant: 'info' | 'success' | 'error' = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, text, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const reloadData = useCallback(
    async (explicitSession?: Session | null) => {
      const activeSession = explicitSession !== undefined ? explicitSession : sessionRef.current;
      setRefreshing(true);
      try {
        let next = await loadAllData(activeSession);
        if (
          activeSession &&
          (activeSession.type === 'admin' || activeSession.type === 'director')
        ) {
          const sessionKey = `${activeSession.type}:${
            activeSession.userId || activeSession.schoolDirectorId || activeSession.schoolId || ''
          }`;
          if (cleanedSessionRef.current !== sessionKey) {
            cleanedSessionRef.current = sessionKey;
            const deletedCount = await cleanupExpiredWeekOverrides(
              activeSession,
              next.schools,
              next.weekOverrides
            );
            if (deletedCount > 0) {
              next = await loadAllData(activeSession);
            }
          }
        }
        setData(next);
      } catch (err) {
        notify(
          `Daten konnten nicht geladen werden: ${
            err instanceof Error ? err.message : 'Verbindungsfehler'
          }`,
          'error'
        );
      } finally {
        setRefreshing(false);
        setLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    reloadData(null);
  }, [reloadData]);

  // Periodic background sync when logged in
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => {
      loadAllData(sessionRef.current)
        .then((next) => setData(next))
        .catch(() => {
          // silent background sync retry
        });
    }, 20000);
    return () => clearInterval(timer);
  }, [session]);

  async function handleLoginSuccess(newSession: Session) {
    setSession(newSession);
    sessionRef.current = newSession;
    const allowed = getNavItemsForRole(newSession.type);
    setCurrentPage(allowed[0]?.id || 'timetable');
    await reloadData(newSession);
  }

  function handleLogout() {
    setSession(null);
    sessionRef.current = null;
    cleanedSessionRef.current = null;
    setCurrentPage('dashboard');
    reloadData(null);
  }

  function handleNavigate(page: PageId) {
    if (!session) return;
    const allowed = getNavItemsForRole(session.type).map((i) => i.id);
    if (allowed.includes(page)) {
      setCurrentPage(page);
    }
  }

  const openProblemCount = data.problemReports.filter(
    (r) => r.status.toLowerCase() !== 'gelöst'
  ).length;

  function renderPage() {
    if (!session) return null;

    if (currentPage === 'dashboard' && (session.type === 'admin' || session.type === 'director')) {
      return (
        <AdminDashboard
          data={data}
          session={session}
          mode="dashboard"
          onNavigate={handleNavigate}
        />
      );
    }

    if (currentPage === 'analytics' && (session.type === 'admin' || session.type === 'director')) {
      return (
        <AdminDashboard
          data={data}
          session={session}
          mode="analytics"
          onNavigate={handleNavigate}
        />
      );
    }

    if (currentPage === 'users' && (session.type === 'admin' || session.type === 'director')) {
      return (
        <UserManagement
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'schools' && session.type === 'admin') {
      return (
        <SchoolsView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'timetable') {
      return (
        <TimetableView
          data={data}
          session={session}
          teacherLessonsMode={false}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'teacher_lessons' && session.type === 'teacher') {
      return (
        <TimetableView
          data={data}
          session={session}
          teacherLessonsMode={true}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (
      currentPage === 'classbook' &&
      (session.type === 'admin' || session.type === 'director' || session.type === 'teacher')
    ) {
      return (
        <ClassbookView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (
      currentPage === 'attendance_reports' &&
      (session.type === 'admin' || session.type === 'director')
    ) {
      return (
        <AttendanceReportsView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'homework') {
      return (
        <HomeworkView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'messages') {
      return (
        <MessagesView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'calendar' && (session.type === 'admin' || session.type === 'director')) {
      return (
        <CalendarView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'announcements') {
      return (
        <AnnouncementsView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'reported_problems' && session.type === 'admin') {
      return (
        <ReportedProblemsView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'report_problem') {
      return (
        <ReportProblemView
          data={data}
          session={session}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'updates_admin' && session.type === 'admin') {
      return (
        <UpdatesView
          data={data}
          session={session}
          adminMode={true}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    if (currentPage === 'updates') {
      return (
        <UpdatesView
          data={data}
          session={session}
          adminMode={false}
          onReload={() => reloadData()}
          onNotify={notify}
        />
      );
    }

    return (
      <TimetableView
        data={data}
        session={session}
        onReload={() => reloadData()}
        onNotify={notify}
      />
    );
  }

  return (
    <>
      <SnowfallOverlay active={festive} theme={theme} />
      {!session ? (
        <LoginView
          schools={data.schools}
          updates={data.updates}
          loadingData={loading}
          theme={theme}
          festive={festive}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleFestive={() => setFestive((f) => !f)}
          onLoginSuccess={handleLoginSuccess}
          onNotify={notify}
        />
      ) : (
        <AppShell
          session={session}
          schools={data.schools}
          teachers={data.teachers}
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onRefresh={() => reloadData()}
          refreshing={refreshing}
          theme={theme}
          festive={festive}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleFestive={() => setFestive((f) => !f)}
          onLogout={handleLogout}
          openProblemCount={openProblemCount}
        >
          {renderPage()}
        </AppShell>
      )}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
