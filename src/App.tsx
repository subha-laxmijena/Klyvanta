import React, { useEffect, useState } from 'react';
import {
  Droplets,
  LayoutDashboard,
  Users,
  ClipboardList,
  CalendarClock,
  FileCheck2,
  FlaskConical,
  MessageSquareText,
  LogOut,
  Menu,
  X,
  Sprout,
  Activity,
} from 'lucide-react';
import { api, setAuthToken } from './services/api';
import { TRANSLATIONS } from './i18n/translations';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { FarmersView } from './components/FarmersView';
import { RequestsView } from './components/RequestsView';
import { SchedulerView } from './components/SchedulerView';
import { AuditView } from './components/AuditView';
import { MlLabView } from './components/MlLabView';
import { CopilotView } from './components/CopilotView';
import { FarmerPortalView } from './components/FarmerPortalView';
import { PumpSimulatorView } from './components/PumpSimulatorView';
import type { AuthUser, Language } from './shared/types';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [language, setLanguage] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !user) {
      api
        .demoLogin('operator@krushjal.demo')
        .then((res) => {
          setAuthToken(res.token);
          setUser(res.user);
          setActiveTab('dashboard');
        })
        .catch(() => {
          // stay on login screen if unavailable
        });
    }
  }, [user]);

  const handleAuthenticated = (authUser: AuthUser) => {
    setUser(authUser);
    setActiveTab(authUser.role === 'farmer' ? 'myPortal' : 'dashboard');
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    setMobileMenuOpen(false);
  };

  if (!user) {
    return (
      <LoginView
        language={language}
        onLanguageChange={setLanguage}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const t = TRANSLATIONS[language];

  const navItems =
    user.role === 'farmer'
      ? [
          { id: 'myPortal', label: t.nav.myPortal, icon: Sprout },
          { id: 'simulator', label: t.nav.simulator, icon: Activity },
          { id: 'copilot', label: t.nav.copilot, icon: MessageSquareText },
        ]
      : [
          { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
          { id: 'farmers', label: t.nav.farmers, icon: Users },
          { id: 'requests', label: t.nav.requests, icon: ClipboardList },
          { id: 'scheduler', label: t.nav.scheduler, icon: CalendarClock },
          { id: 'audit', label: t.nav.audit, icon: FileCheck2 },
          { id: 'simulator', label: t.nav.simulator, icon: Activity },
          { id: 'mlLab', label: t.nav.mlLab, icon: FlaskConical },
          { id: 'copilot', label: t.nav.copilot, icon: MessageSquareText },
        ];

  const currentNavLabel = navItems.find((n) => n.id === activeTab)?.label ?? navItems[0].label;

  return (
    <div className="min-h-screen bg-[#F3F7F4] text-[#0F2421] flex">
      {/* Desktop Deep Monsoon-Teal Sidebar (260px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B3B36] text-white no-print">
        <div className="px-6 py-5 border-b border-white/10 flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-emerald-400 flex items-center justify-center text-[#0B3B36] shrink-0">
            <Droplets className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block text-lg font-bold tracking-tight text-white leading-none">KRUSHJAL</span>
            <span className="block text-[11px] text-amber-200/90 mt-1">
              {language === 'or' ? 'ଗ୍ରାମ ୱେବସାଇଟ୍' : 'Village Website'}
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto" aria-label="Main workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500/25 text-amber-200 ring-1 ring-amber-300/40'
                    : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 text-xs space-y-3 bg-[#082E2A]">
          <div>
            <p className="font-semibold text-white truncate">{user.name}</p>
            <p className="text-emerald-200/80 truncate mt-0.5">{t.roles[user.role]}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.auth.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-[#0B3B36] text-white h-full flex flex-col z-10">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-emerald-400 flex items-center justify-center text-[#0B3B36]">
                  <Droplets className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="text-base font-bold text-white">KRUSHJAL</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-emerald-100 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl cursor-pointer ${
                      active
                        ? 'bg-emerald-500/25 text-amber-200 ring-1 ring-amber-300/40'
                        : 'text-emerald-100/85 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full px-3 py-2 text-xs font-semibold text-white bg-white/10 border border-white/15 rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.auth.signOut}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Contextual Top Header */}
        <header className="bg-white border-b border-emerald-950/10 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-[#0B3B36] hover:bg-emerald-50 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm text-slate-500 truncate">
              <span>{language === 'or' ? 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପ' : 'Mahanadi Village Project'}</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-bold text-[#0B3B36]">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/80 rounded-lg" role="group" aria-label="Switch language">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'en' ? 'bg-[#0B3B36] text-white' : 'text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('or')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'or' ? 'bg-[#0B3B36] text-white' : 'text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                ଓଡ଼ିଆ
              </button>
            </div>

            <span className="hidden md:inline text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
              {user.name} · {t.roles[user.role]}
            </span>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {activeTab === 'dashboard' && user.role !== 'farmer' && (
            <DashboardView user={user} language={language} onNavigate={setActiveTab} />
          )}
          {activeTab === 'farmers' && user.role !== 'farmer' && (
            <FarmersView user={user} language={language} />
          )}
          {activeTab === 'requests' && user.role !== 'farmer' && (
            <RequestsView user={user} language={language} onNavigate={setActiveTab} />
          )}
          {activeTab === 'scheduler' && user.role !== 'farmer' && (
            <SchedulerView user={user} language={language} onNavigate={setActiveTab} />
          )}
          {activeTab === 'audit' && user.role !== 'farmer' && <AuditView language={language} />}
          {activeTab === 'simulator' && <PumpSimulatorView language={language} />}
          {activeTab === 'mlLab' && user.role !== 'farmer' && <MlLabView language={language} />}
          {activeTab === 'myPortal' && user.role === 'farmer' && (
            <FarmerPortalView language={language} />
          )}
          {activeTab === 'copilot' && <CopilotView user={user} language={language} />}
        </main>
      </div>
    </div>
  );
}
