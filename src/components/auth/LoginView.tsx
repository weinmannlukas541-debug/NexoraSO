import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Search,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Building2,
  Megaphone,
  AlertCircle,
  Sun,
  Moon,
  ExternalLink,
  Snowflake,
  TreePine,
} from 'lucide-react';
import type { NexoraUpdate, School, Session } from '../../types/nexora';
import { loginAdmin, loginDirector, loginSchoolUser } from '../../services/supabase';
import { Modal } from '../ui/Modal';
import { formatDateTimeDE } from '../../utils/format';

interface LoginViewProps {
  schools: School[];
  updates: NexoraUpdate[];
  loadingData: boolean;
  theme: 'dark' | 'light';
  festive: boolean;
  onToggleTheme: () => void;
  onToggleFestive: () => void;
  onLoginSuccess: (session: Session) => Promise<void>;
  onNotify: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

export function LoginView({
  schools,
  updates,
  loadingData,
  theme,
  festive,
  onToggleTheme,
  onToggleFestive,
  onLoginSuccess,
  onNotify,
}: LoginViewProps) {
  const [search, setSearch] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [adminOpen, setAdminOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState('admin@untas.de');
  const [adminPass, setAdminPass] = useState('');

  const [directorOpen, setDirectorOpen] = useState(false);
  const [directorName, setDirectorName] = useState('');
  const [directorPass, setDirectorPass] = useState('');

  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [importantOpen, setImportantOpen] = useState(false);

  const selectedSchool = useMemo(
    () => schools.find((s) => s.id === selectedSchoolId) || null,
    [schools, selectedSchoolId]
  );

  const filteredSchools = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter((s) => `${s.name} ${s.city}`.toLowerCase().includes(q));
  }, [schools, search]);

  async function handleSchoolLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSchool || !username.trim() || !password) {
      onNotify('Bitte Benutzername und Passwort eingeben.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const s = await loginSchoolUser(selectedSchool.id, username.trim(), password);
      await onLoginSuccess(s);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!adminEmail.trim() || !adminPass) {
      onNotify('E-Mail und Passwort eingeben.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const s = await loginAdmin(adminEmail.trim(), adminPass);
      setAdminOpen(false);
      await onLoginSuccess(s);
      onNotify('Als Administrator angemeldet.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDirectorLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!directorName.trim() || !directorPass) {
      onNotify('Direktor-Name und Passwort eingeben.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const s = await loginDirector(directorName.trim(), directorPass);
      setDirectorOpen(false);
      await onLoginSuccess(s);
      onNotify('Als Schuldirektor angemeldet.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Direktor-Anmeldung fehlgeschlagen.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090e1a] text-slate-900 dark:text-slate-100">
      <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-4 bg-white/80 dark:bg-[#0d1424]/80 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 transition-colors ${
              festive
                ? 'bg-gradient-to-br from-rose-600 to-emerald-700'
                : 'bg-blue-600'
            }`}
          >
            {festive ? <TreePine className="w-5 h-5" /> : <Calendar className="w-5 h-5" />}
          </div>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
            Nexora
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setImportantOpen(true)}
            className="min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <AlertCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Wichtig</span>
          </button>
          <button
            type="button"
            onClick={() => setUpdatesOpen(true)}
            className="min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Megaphone className="w-4 h-4" />
            <span>Updates</span>
          </button>
          <button
            type="button"
            onClick={onToggleFestive}
            aria-label={festive ? 'Weihnachtslook ausschalten' : 'Weihnachtslook einschalten'}
            title={festive ? 'Weihnachtslook aktiv' : 'Weihnachtslook aktivieren'}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors ${
              festive
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Snowflake className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Design umschalten"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 relative z-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch">
          <section className="lg:col-span-3 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            {!selectedSchool ? (
              <div>
                {festive && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">
                    Frohe Adventszeit · Winter-Edition
                  </p>
                )}
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Schule auswählen
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  Wähle deine Schule, um dich als Klasse oder Lehrkraft anzumelden.
                </p>

                <div className="relative mt-6">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Schulname oder Ort suchen…"
                    className="w-full pl-10 pr-4 py-3 min-h-[44px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                  />
                </div>

                <div className="mt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
                  {loadingData ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : filteredSchools.length === 0 ? (
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
                      Keine passende Schule gefunden.
                    </div>
                  ) : (
                    filteredSchools.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelectedSchoolId(s.id);
                          setUsername('');
                          setPassword('');
                        }}
                        className="w-full text-left px-4 py-3.5 min-h-[56px] rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 hover:bg-blue-500/5 transition-colors flex items-center justify-between gap-3 group"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                            {s.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                            <span>{s.city || 'Kein Ort'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{s.classes.length} Klassen</span>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSchoolLogin} className="flex flex-col h-full justify-between">
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedSchoolId(null)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-5 min-h-[36px]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Andere Schule wählen
                  </button>

                  <div className="pb-4 mb-5 border-b border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      Ausgewählte Schule
                    </div>
                    <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                      {selectedSchool.name}
                    </h1>
                    {selectedSchool.city && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {selectedSchool.city}
                      </p>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="login-username"
                        className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                      >
                        Benutzername oder Lehrerkürzel
                      </label>
                      <input
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="z. B. 10a oder MUE"
                        className="w-full px-4 py-3 min-h-[44px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                      >
                        Passwort
                      </label>
                      <input
                        id="login-password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-4 py-3 min-h-[44px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-6 min-h-[46px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Anmeldung läuft…' : 'Anmelden'}
                </button>
              </form>
            )}
          </section>

          <aside className="lg:col-span-2 bg-white dark:bg-[#111927] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Verwaltungszugang
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Administratoren und Schuldirektoren greifen direkt auf Benutzerverwaltung, Stundenpläne und Analysen zu.
              </p>

              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setAdminPass('');
                    setAdminOpen(true);
                  }}
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 hover:bg-blue-500/5 transition-colors flex items-center gap-3 text-left"
                >
                  <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Admin-Anmeldung
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Systemweite Steuerung & Analyse
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDirectorPass('');
                    setDirectorOpen(true);
                  }}
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 hover:bg-blue-500/5 transition-colors flex items-center gap-3 text-left"
                >
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Schuldirektor-Anmeldung
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Leitung einer zugewiesenen Schule
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {updates.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Letztes Update
                </div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                  {updates[0].title}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {updates[0].description}
                </p>
                <button
                  type="button"
                  onClick={() => setUpdatesOpen(true)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mt-2 inline-block"
                >
                  Alle Updates ansehen
                </button>
              </div>
            )}
          </aside>
        </div>
      </main>

      <Modal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        title="Admin-Anmeldung"
        subtitle="Mit Supabase-Administrator-Konto anmelden."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAdminLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              E-Mail
            </label>
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full px-4 py-2.5 min-h-[44px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Passwort
            </label>
            <input
              type="password"
              value={adminPass}
              onChange={(e) => setAdminPass(e.target.value)}
              autoFocus
              className="w-full px-4 py-2.5 min-h-[44px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAdminOpen(false)}
              className="px-4 py-2.5 min-h-[42px] text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[42px] text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
            >
              {submitting ? 'Prüfe…' : 'Anmelden'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={directorOpen}
        onClose={() => setDirectorOpen(false)}
        title="Schuldirektor-Anmeldung"
        subtitle="Mit Direktor-Namen und Passwort anmelden."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleDirectorLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Direktor-Name
            </label>
            <input
              type="text"
              autoComplete="username"
              value={directorName}
              onChange={(e) => setDirectorName(e.target.value)}
              placeholder="z. B. Max Mustermann"
              className="w-full px-4 py-2.5 min-h-[44px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Passwort
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={directorPass}
              onChange={(e) => setDirectorPass(e.target.value)}
              className="w-full px-4 py-2.5 min-h-[44px] text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b111e] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setDirectorOpen(false)}
              className="px-4 py-2.5 min-h-[42px] text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[42px] text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
            >
              {submitting ? 'Prüfe…' : 'Anmelden'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={updatesOpen}
        onClose={() => setUpdatesOpen(false)}
        title="Nexora Updates"
        subtitle="Aktuelle Neuigkeiten und Änderungen."
        maxWidthClass="max-w-xl"
      >
        {updates.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Noch keine Updates veröffentlicht.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {updates.map((u) => (
              <article key={u.id} className="py-4 first:pt-0 last:pb-0">
                <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                  {u.title}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {formatDateTimeDE(u.createdAt)} · {u.createdBy}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 whitespace-pre-wrap leading-relaxed">
                  {u.description}
                </p>
              </article>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={importantOpen}
        onClose={() => setImportantOpen(false)}
        title="Wichtige Informationen zu Nexora"
        subtitle="Hinweise zu Betrieb, Datenschutz und Projektinfos."
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Weitere Informationen über Nexora, Projektupdates und Hinweise findest du auf der offiziellen Informationsseite.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setImportantOpen(false)}
            className="px-4 py-2.5 min-h-[42px] text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700"
          >
            Schließen
          </button>
          <a
            href="https://nexorauberuns.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white"
          >
            Seite öffnen
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </Modal>
    </div>
  );
}
