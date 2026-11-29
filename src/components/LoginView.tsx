import React, { useState } from 'react';
import { Droplets, ShieldCheck, ArrowRight, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, setAuthToken } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import type { AuthUser, Language } from '../shared/types';

interface LoginViewProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function LoginView({ language, onLanguageChange, onAuthenticated }: LoginViewProps) {
  const t = TRANSLATIONS[language];
  const [mode, setMode] = useState<'login' | 'recover'>('login');
  const [contact, setContact] = useState('operator@klyvanta.demo');
  const [password, setPassword] = useState('operator123');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleDemoLogin = async (demoContact: string) => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await api.demoLogin(demoContact);
      setAuthToken(res.token);
      if (res.user.preferred_language) {
        onLanguageChange(res.user.preferred_language);
      }
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(contact, password);
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await api.recoverPassword(contact, newPassword);
        setSuccessMsg(res.message);
        setNewPassword('');
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F9] text-slate-900 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full bg-white border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <Droplets className="w-5 h-5 text-cyan-800" aria-hidden="true" />
          <span className="text-lg font-bold tracking-tight text-[#0F2A3D]">Klyvanta</span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600" aria-label="Platform capabilities">
          <span className="whitespace-nowrap shrink-0">FAO-56 Demand</span>
          <span className="whitespace-nowrap shrink-0">Fair Pump Scheduling</span>
          <span className="whitespace-nowrap shrink-0">Water &amp; Energy Audit</span>
          <span className="whitespace-nowrap shrink-0">English / ଓଡ଼ିଆ Copilot</span>
        </nav>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0" role="group" aria-label="Language switch">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              language === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('or')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              language === 'or' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ଓଡ଼ିଆ
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left column: Domain brief, schematic diagram, role matrix */}
        <section className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8">
          <div>
            <p className="text-xs font-medium text-cyan-800 tracking-wide">
              Odisha Community Lift-Irrigation Schemes · Pani Panchayat Decision Support
            </p>
            <h1 className="mt-3 text-3xl lg:text-4xl font-bold tracking-tight text-[#0F2A3D] leading-tight">
              {t.auth.subtitle}
            </h1>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-2xl">
              {t.advisoryOnlyBanner}
            </p>

            {/* Clean inline hydraulic workflow SVG diagram */}
            <div className="mt-8 border border-slate-200 rounded-lg bg-[#F9FBFC] p-5">
              <p className="text-xs font-medium text-slate-500 mb-3">
                Decision-Support &amp; Accountability Pipeline (Demo Unit 01 · Mahanadi Branch Canal)
              </p>
              <svg viewBox="0 0 680 116" className="w-full h-auto" role="img" aria-label="Lift irrigation scheduling and audit pipeline">
                <defs>
                  <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#0E7490" />
                  </marker>
                </defs>
                {[
                  { x: 6, title: '1. FAO-56 Demand', sub: 'ETc = ETo × Kc' },
                  { x: 178, title: '2. Fair Scheduler', sub: 'No overlapping slots' },
                  { x: 350, title: '3. Pump Readings', sub: 'Simulated / Manual' },
                  { x: 522, title: '4. Audit & Copilot', sub: 'Variance + EN/OR' },
                ].map((box, i) => (
                  <g key={box.title}>
                    <rect x={box.x} y="20" width="152" height="74" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                    <text x={box.x + 12} y="49" fill="#0F2A3D" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                      {box.title}
                    </text>
                    <text x={box.x + 12} y="71" fill="#475569" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                      {box.sub}
                    </text>
                    {i < 3 && (
                      <line
                        x1={box.x + 154}
                        y1="57"
                        x2={box.x + 174}
                        y2="57"
                        stroke="#0E7490"
                        strokeWidth="1.5"
                        markerEnd="url(#arrow)"
                      />
                    )}
                  </g>
                ))}
              </svg>
            </div>

            {/* Role permissions matrix matching Page 1 of the PDF */}
            <div className="mt-8">
              <h2 className="text-sm font-semibold text-[#0F2A3D] mb-3">Role-Based Access &amp; Safeguards</h2>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Role</th>
                      <th className="py-2.5 px-3 font-semibold">Can do</th>
                      <th className="py-2.5 px-3 font-semibold">Cannot do</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-700">
                    <tr>
                      <td className="py-2.5 px-3 font-medium text-slate-900">Farmer</td>
                      <td className="py-2.5 px-3">Own profile, fields, request, allocation &amp; slot, notices</td>
                      <td className="py-2.5 px-3 text-slate-500">View other farmers or edit scheme settings</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-medium text-slate-900">Operator / Admin</td>
                      <td className="py-2.5 px-3">Manage requests, pump config, schedule, readings, audit</td>
                      <td className="py-2.5 px-3 text-slate-500">Change historical audit records without trace</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-medium text-slate-900">Scheme Viewer</td>
                      <td className="py-2.5 px-3">Aggregated performance, reports, exceptions &amp; ML lab</td>
                      <td className="py-2.5 px-3 text-slate-500">Edit operational records unless authorised</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <p className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500">
            {t.sampleDataBanner}
          </p>
        </section>

        {/* Right column: Demo quick-entry & Credential Login / Recovery */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#0F2A3D]">{t.auth.demoQuickAccess}</h2>
            <p className="mt-1 text-xs text-slate-500">
              Select a role to launch the seeded Mahanadi Demo Unit 01 walkthrough immediately.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('operator@klyvanta.demo')}
                className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-medium text-white bg-[#0F2A3D] hover:bg-[#163B54] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{t.auth.operatorDemo}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('FRM-101')}
                className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{t.auth.farmerDemo}</span>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('viewer@klyvanta.demo')}
                className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{t.auth.viewerDemo}</span>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <div className="my-7 border-t border-slate-200" />

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#0F2A3D]">
                {mode === 'login' ? t.auth.credentialsHeading : t.auth.recoverTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'recover' : 'login');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="text-xs font-medium text-cyan-800 hover:underline cursor-pointer"
              >
                {mode === 'login' ? t.auth.recoverLink : t.auth.backToLogin}
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2" role="status">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-contact" className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.auth.idLabel}
                </label>
                <input
                  id="login-contact"
                  type="text"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="operator@klyvanta.demo or FRM-101"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-700/30 focus:border-cyan-700"
                />
              </div>

              {mode === 'login' ? (
                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.auth.passwordLabel}
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-700/30 focus:border-cyan-700"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="recover-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.auth.newPasswordLabel}
                  </label>
                  <input
                    id="recover-password"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-700/30 focus:border-cyan-700"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full px-4 py-2.5 text-sm font-medium text-white bg-cyan-800 hover:bg-cyan-900 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {mode === 'login' ? (
                  <>
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>{t.auth.signIn}</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                    <span>{t.auth.resetPasswordBtn}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
            <p className="font-medium text-slate-700">Demo accounts (scrypt-hashed in SQLite):</p>
            <p className="font-mono">operator@klyvanta.demo / operator123</p>
            <p className="font-mono">FRM-101 .. FRM-105 / farmer123 · viewer@klyvanta.demo / viewer123</p>
          </div>
        </section>
      </main>
    </div>
  );
}
