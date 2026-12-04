import React, { useMemo, useState } from 'react';
import {
  LayoutGrid,
  BarChart3,
  Users,
  Calendar,
  Building2,
  BookMarked,
  ClipboardList,
  BookOpen,
  MessageSquare,
  CalendarDays,
  Megaphone,
  Edit3,
  AlertTriangle,
  Flag,
  LogOut,
  RefreshCw,
  Sun,
  Moon,
  MoreHorizontal,
  ExternalLink,
  X,
  Snowflake,
  TreePine,
} from 'lucide-react';
import type { PageId, RoleType, School, Session, Teacher } from '../../types/nexora';

export interface NavItem {
  id: PageId;
  label: string;
  shortLabel?: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function getNavItemsForRole(role: RoleType): NavItem[] {
  if (role === 'admin') {
    return [
      { id: 'dashboard', label: 'Übersicht', shortLabel: 'Übersicht', section: 'Steuerung', icon: LayoutGrid },
      { id: 'analytics', label: 'Analysetools', shortLabel: 'Analyse', section: 'Steuerung', icon: BarChart3 },
      { id: 'users', label: 'Benutzerverwaltung', shortLabel: 'Benutzer', section: 'Verwaltung', icon: Users },
      { id: 'schools', label: 'Schulen', shortLabel: 'Schulen', section: 'Verwaltung', icon: Building2 },
      { id: 'timetable', label: 'Stundenplan', shortLabel: 'Plan', section: 'Unterricht', icon: Calendar },
      { id: 'classbook', label: 'Klassenbuch', shortLabel: 'Klassenbuch', section: 'Unterricht', icon: BookMarked },
      { id: 'attendance_reports', label: 'Fehlzeiten & Berichte', shortLabel: 'Fehlzeiten', section: 'Unterricht', icon: ClipboardList },
      { id: 'homework', label: 'Hausaufgaben', shortLabel: 'Aufgaben', section: 'Unterricht', icon: BookOpen },
      { id: 'calendar', label: 'Schulveranstaltungen', shortLabel: 'Termine', section: 'Kommunikation', icon: CalendarDays },
      { id: 'messages', label: 'Nachrichten', shortLabel: 'Nachrichten', section: 'Kommunikation', icon: MessageSquare },
      { id: 'announcements', label: 'Ankündigungen', shortLabel: 'Infos', section: 'Kommunikation', icon: Megaphone },
      { id: 'reported_problems', label: 'Gemeldete Probleme', shortLabel: 'Probleme', section: 'Support', icon: AlertTriangle },
      { id: 'report_problem', label: 'Problem melden', shortLabel: 'Melden', section: 'Support', icon: Flag },
      { id: 'updates_admin', label: 'Updates verwalten', shortLabel: 'Updates', section: 'Support', icon: Megaphone },
    ];
  }
  if (role === 'director') {
    return [
      { id: 'dashboard', label: 'Meine Schule', shortLabel: 'Schule', section: 'Steuerung', icon: Building2 },
      { id: 'analytics', label: 'Schulanalyse', shortLabel: 'Analyse', section: 'Steuerung', icon: BarChart3 },
      { id: 'users', label: 'Benutzer & Klassen', shortLabel: 'Benutzer', section: 'Verwaltung', icon: Users },
      { id: 'timetable', label: 'Stundenplan', shortLabel: 'Plan', section: 'Unterricht', icon: Calendar },
      { id: 'classbook', label: 'Digitales Klassenbuch', shortLabel: 'Klassenbuch', section: 'Unterricht', icon: BookMarked },
      { id: 'attendance_reports', label: 'Fehlzeiten', shortLabel: 'Fehlzeiten', section: 'Unterricht', icon: ClipboardList },
      { id: 'homework', label: 'Hausaufgaben', shortLabel: 'Aufgaben', section: 'Unterricht', icon: BookOpen },
      { id: 'calendar', label: 'Veranstaltungen', shortLabel: 'Termine', section: 'Kommunikation', icon: CalendarDays },
      { id: 'messages', label: 'Nachrichten', shortLabel: 'Nachrichten', section: 'Kommunikation', icon: MessageSquare },
      { id: 'announcements', label: 'Ankündigungen', shortLabel: 'Infos', section: 'Kommunikation', icon: Megaphone },
      { id: 'report_problem', label: 'Problem melden', shortLabel: 'Melden', section: 'Support', icon: Flag },
      { id: 'updates', label: 'Updates', shortLabel: 'Updates', section: 'Support', icon: Megaphone },
    ];
  }
  if (role === 'teacher') {
    return [
      { id: 'timetable', label: 'Stundenplan', shortLabel: 'Plan', section: 'Unterricht', icon: Calendar },
      { id: 'teacher_lessons', label: 'Hausaufgaben & Arbeiten', shortLabel: 'Unterricht', section: 'Unterricht', icon: Edit3 },
      { id: 'classbook', label: 'Klassenbuch', shortLabel: 'Klassenbuch', section: 'Unterricht', icon: BookMarked },
      { id: 'homework', label: 'Hausaufgaben', shortLabel: 'Aufgaben', section: 'Unterricht', icon: BookOpen },
      { id: 'messages', label: 'Nachrichten', shortLabel: 'Nachrichten', section: 'Kommunikation', icon: MessageSquare },
      { id: 'announcements', label: 'Ankündigungen', shortLabel: 'Infos', section: 'Kommunikation', icon: Megaphone },
      { id: 'report_problem', label: 'Problem melden', shortLabel: 'Melden', section: 'Support', icon: Flag },
      { id: 'updates', label: 'Updates', shortLabel: 'Updates', section: 'Support', icon: Megaphone },
    ];
  }
  return [
    { id: 'timetable', label: 'Stundenplan', shortLabel: 'Plan', section: 'Schule', icon: Calendar },
    { id: 'homework', label: 'Hausaufgaben', shortLabel: 'Aufgaben', section: 'Schule', icon: BookOpen },
    { id: 'messages', label: 'Nachrichten', shortLabel: 'Nachrichten', section: 'Schule', icon: MessageSquare },
    { id: 'announcements', label: 'Ankündigungen', shortLabel: 'Infos', section: 'Schule', icon: Megaphone },
    { id: 'report_problem', label: 'Problem melden', shortLabel: 'Melden', section: 'Support', icon: Flag },
    { id: 'updates', label: 'Updates', shortLabel: 'Updates', section: 'Support', icon: Megaphone },
  ];
}

interface AppShellProps {
  session: Session;
  schools: School[];
  teachers: Teacher[];
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  onRefresh: () => void;
  refreshing: boolean;
  theme: 'dark' | 'light';
  festive: boolean;
  onToggleTheme: () => void;
  onToggleFestive: () => void;
  onLogout: () => void;
  openProblemCount: number;
  children: React.ReactNode;
}

export function AppShell({
  session,
  schools,
  teachers,
  currentPage,
  onNavigate,
  onRefresh,
  refreshing,
  theme,
  festive,
  onToggleTheme,
  onToggleFestive,
  onLogout,
  openProblemCount,
  children,
}: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const navItems = useMemo(() => getNavItemsForRole(session.type), [session.type]);
  const activeItem = navItems.find((i) => i.id === currentPage) || navItems[0];

  const groupedSections = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    navItems.forEach((item) => {
      const list = map.get(item.section) || [];
      list.push(item);
      map.set(item.section, list);
    });
    return Array.from(map.entries());
  }, [navItems]);

  const contextLabel = useMemo(() => {
    if (session.type === 'admin') return `Administrator · ${session.email || ''}`;
    const s = schools.find((x) => x.id === session.schoolId);
    if (session.type === 'director') {
      return `${s?.name || 'Schule'} · Direktor (${session.name || ''})`;
    }
    if (session.type === 'teacher') {
      const t = teachers.find((x) => x.id === session.teacherId);
      return `${s?.name || 'Schule'} · ${t?.name || session.teacherName || 'Lehrkraft'}`;
    }
    const c = s?.classes.find((x) => x.id === session.classId);
    return `${s?.name || 'Schule'} · Klasse ${c?.name || ''}`;
  }, [session, schools, teachers]);

  const primaryMobileTabs = useMemo(() => {
    if (session.type === 'admin' || session.type === 'director') {
      return navItems.slice(0, 4);
    }
    return navItems.slice(0, 4);
  }, [navItems, session.type]);

  const showMoreInMobile = navItems.length > 4;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090e1a] text-slate-900 dark:text-slate-100">
      {/* Top Bar: clean 1-row structure, <= 56px on mobile */}
      <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 lg:px-6 bg-white/90 dark:bg-[#0d1424]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0 lg:w-56">
            <div
              className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 transition-colors ${
                festive
                  ? 'bg-gradient-to-br from-rose-600 to-emerald-700'
                  : 'bg-blue-600'
              }`}
            >
              {festive ? <TreePine className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
            </div>
            <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
              Nexora
            </span>
          </div>
          <div className="hidden lg:flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 dark:text-slate-500">/</span>
            <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
              {activeItem?.label}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
              {contextLabel}
            </span>
          </div>
          <span className="lg:hidden font-display font-semibold text-sm truncate">
            {activeItem?.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Daten aktualisieren"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onToggleFestive}
            aria-label={festive ? 'Weihnachtslook ausschalten' : 'Weihnachtslook einschalten'}
            title={festive ? 'Weihnachtslook aktiv' : 'Weihnachtslook aktivieren'}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
              festive
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Snowflake className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Design umschalten"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Abmelden</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto px-3 py-5">
          <nav className="space-y-6" aria-label="Hauptnavigation">
            {groupedSections.map(([section, items]) => (
              <div key={section}>
                <div className="px-3 mb-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
                  {section}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = item.id === currentPage;
                    const showCount = item.id === 'reported_problems' && openProblemCount > 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onNavigate(item.id)}
                        className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {showCount && (
                          <span className="text-xs font-mono tabular-nums text-amber-600 dark:text-amber-400">
                            {openProblemCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 px-2 space-y-2">
            <a
              href="https://nexorauberuns.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 transition-colors flex items-center justify-between"
            >
              <span>Wichtige Infos</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 px-2.5 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7 pb-24 lg:pb-10">
          <div className="max-w-7xl mx-auto min-w-0">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0d1424]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div
          className={`grid ${showMoreInMobile ? 'grid-cols-5' : 'grid-cols-4'} items-center h-16`}
        >
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const active = item.id === currentPage;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMoreOpen(false);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-blue-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none truncate max-w-full">
                  {item.shortLabel || item.label}
                </span>
              </button>
            );
          })}
          {showMoreInMobile && (
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                moreOpen || !primaryMobileTabs.some((t) => t.id === currentPage)
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <MoreHorizontal className="w-5 h-5" />
              <span className="text-[11px] leading-none">Mehr</span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full bg-white dark:bg-[#111927] border-t border-slate-200 dark:border-slate-800 rounded-t-3xl max-h-[82vh] flex flex-col overflow-hidden pb-safe">
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <div className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Navigation
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {contextLabel}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Menü schließen"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-5">
              {groupedSections.map(([section, items]) => (
                <div key={section}>
                  <div className="px-2 mb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
                    {section}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const active = item.id === currentPage;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onNavigate(item.id);
                            setMoreOpen(false);
                          }}
                          className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                            active
                              ? 'border-blue-500/40 bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                              : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="text-xs leading-tight truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <a
                  href="https://nexorauberuns.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  Wichtige Infos
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onLogout();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  Abmelden
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
