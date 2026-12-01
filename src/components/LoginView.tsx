import React, { useState } from 'react';
import {
  Droplets,
  Sprout,
  Wrench,
  Eye,
  ShieldCheck,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  UserPlus,
} from 'lucide-react';
import { api, setAuthToken } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import type { AuthUser, CropType, Language, SoilType } from '../shared/types';

interface LoginViewProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function LoginView({ language, onLanguageChange, onAuthenticated }: LoginViewProps) {
  const t = TRANSLATIONS[language];
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [contact, setContact] = useState('operator@krushjal.demo');
  const [password, setPassword] = useState('operator123');
  const [newPassword, setNewPassword] = useState('');

  // New user registration state
  const [regName, setRegName] = useState('');
  const [regContact, setRegContact] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regRole, setRegRole] = useState<'farmer' | 'viewer'>('farmer');
  const [regZone, setRegZone] = useState('Zone A');
  const [regAreaHa, setRegAreaHa] = useState('1.0');
  const [regCrop, setRegCrop] = useState<CropType>('paddy');
  const [regSoil, setRegSoil] = useState<SoilType>('clay_loam');
  const [regFieldName, setRegFieldName] = useState('');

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

    if (mode === 'register') {
      const cleanName = regName.trim();
      const cleanContact = regContact.trim();
      if (cleanName.length < 2) {
        setError(
          language === 'or'
            ? 'ଦୟାକରି ଆପଣଙ୍କ ପୂରା ନାମ ଲେଖନ୍ତୁ (ଅତି କମ୍ ରେ ୨ ଅକ୍ଷର)।'
            : 'Please enter your full name (at least 2 characters).',
        );
        return;
      }
      if (cleanContact.length < 3 || /\s/.test(cleanContact)) {
        setError(
          language === 'or'
            ? 'ଦୟାକରି ସଠିକ୍ ଇମେଲ୍, ଫୋନ୍ କିମ୍ବା ଲଗଇନ୍ ID ଲେଖନ୍ତୁ (ଖାଲି ସ୍ଥାନ ନ ରଖି)।'
            : 'Please enter a valid Email, Phone, or Login ID without spaces.',
        );
        return;
      }
      if (regPassword.length < 6) {
        setError(
          language === 'or'
            ? 'ପାସୱାର୍ଡ ଅତି କମ୍ ରେ ୬ ଅକ୍ଷର ହେବା ଦରକାର।'
            : 'Password must be at least 6 characters long.',
        );
        return;
      }
      if (regPassword !== regConfirmPassword) {
        setError(
          language === 'or'
            ? 'ଦୁଇଟି ପାସୱାର୍ଡ ସମାନ ନୁହେଁ। ଦୟାକରି ପୁଣି ଯାଞ୍ଚ କରନ୍ତୁ।'
            : 'Passwords do not match. Please type the same password twice.',
        );
        return;
      }
      const parsedArea = Number(regAreaHa);
      if (regRole === 'farmer' && (!Number.isFinite(parsedArea) || parsedArea < 0.05 || parsedArea > 50)) {
        setError(
          language === 'or'
            ? 'ଜମିର ଆକାର ୦.୦୫ ରୁ ୫୦ ହେକ୍ଟର ମଧ୍ୟରେ ହେବା ଦରକାର।'
            : 'Farm size must be between 0.05 and 50 hectares.',
        );
        return;
      }
      setLoading(true);
      try {
        const res = await api.register({
          name: cleanName,
          contact: cleanContact,
          password: regPassword,
          role: regRole,
          preferred_language: language,
          zone: regRole === 'farmer' ? regZone : undefined,
          area_ha: regRole === 'farmer' ? parsedArea : undefined,
          crop: regRole === 'farmer' ? regCrop : undefined,
          soil_type: regRole === 'farmer' ? regSoil : undefined,
          field_name: regRole === 'farmer' && regFieldName.trim() ? regFieldName.trim() : undefined,
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Registration failed');
      } finally {
        setLoading(false);
      }
      return;
    }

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

  const switchMode = (next: 'login' | 'register' | 'recover') => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
  };

  return (
    <div className="min-h-screen bg-[#F3F7F4] text-[#0F2421] flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full bg-white border-b border-emerald-950/10 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-700 to-cyan-700 flex items-center justify-center text-white">
            <Droplets className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight text-[#0B3B36] leading-none">KRUSHJAL</span>
            <span className="text-[11px] font-medium text-emerald-700 mt-0.5">{t.brandTagline}</span>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Platform highlights">
          <span className="whitespace-nowrap shrink-0">Crop Water Check</span>
          <span className="whitespace-nowrap shrink-0">Fair Pump Turns</span>
          <span className="whitespace-nowrap shrink-0">Water &amp; Power Audit</span>
          <span className="whitespace-nowrap shrink-0">English / ଓଡ଼ିଆ</span>
        </nav>

        <div className="flex items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/80 rounded-lg shrink-0" role="group" aria-label="Language switch">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              language === 'en' ? 'bg-[#0B3B36] text-white' : 'text-emerald-900 hover:bg-emerald-100'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('or')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              language === 'or' ? 'bg-[#0B3B36] text-white' : 'text-emerald-900 hover:bg-emerald-100'
            }`}
          >
            ଓଡ଼ିଆ
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: Rich colorful Odisha agro-hydrology story + visual canal-to-field diagram */}
        <section className="lg:col-span-7 flex flex-col justify-between bg-white border border-emerald-950/10 rounded-2xl overflow-hidden">
          {/* Colorful Monsoon-Teal & Canal-Blue Hero Band */}
          <div className="bg-gradient-to-br from-[#0B3B36] via-[#0F524C] to-[#0E7490] text-white p-7 sm:p-8">
            <p className="text-xs font-medium text-amber-200">
              {language === 'or'
                ? 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପ · ଗ୍ରାମ ୱେବସାଇଟ୍'
                : 'Mahanadi Village Project · Village Website'}
            </p>
            <h1 className="mt-2.5 text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-white">
              {t.auth.subtitle}
            </h1>
            <p className="mt-3.5 text-sm sm:text-base text-emerald-50/90 leading-relaxed max-w-2xl">
              {t.auth.plainLead}
            </p>

            {/* Colorful, easy-to-understand Canal → Pump → Farm → Fair Check SVG scene */}
            <div className="mt-6 rounded-xl bg-white/10 border border-white/15 p-4">
              <svg viewBox="0 0 680 128" className="w-full h-auto" role="img" aria-label="How KRUSHJAL helps move canal water fairly to farms">
                <defs>
                  <linearGradient id="waterFlow" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#34D399" />
                  </linearGradient>
                  <marker id="flowArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#FDE68A" />
                  </marker>
                </defs>
                {[
                  { x: 6, step: 'Step 1', title: 'Ask for Water', sub: 'Crop & farm size', fill: '#0EA5E9' },
                  { x: 178, step: 'Step 2', title: 'Fair Pump Turn', sub: 'Clear time slot', fill: '#10B981' },
                  { x: 350, step: 'Step 3', title: 'Water Reaches', sub: 'Check actual flow', fill: '#F59E0B' },
                  { x: 522, step: 'Step 4', title: 'Clear Record', sub: 'Honest audit log', fill: '#38BDF8' },
                ].map((box, i) => (
                  <g key={box.title}>
                    <rect x={box.x} y="16" width="152" height="94" rx="12" fill="rgba(255,255,255,0.96)" />
                    <rect x={box.x} y="16" width="152" height="8" rx="4" fill={box.fill} />
                    <text x={box.x + 14} y="44" fill="#64748B" fontSize="10.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                      {box.step}
                    </text>
                    <text x={box.x + 14} y="68" fill="#0B3B36" fontSize="13.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                      {box.title}
                    </text>
                    <text x={box.x + 14} y="90" fill="#475569" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">
                      {box.sub}
                    </text>
                    {i < 3 && (
                      <line
                        x1={box.x + 155}
                        y1="64"
                        x2={box.x + 174}
                        y2="64"
                        stroke="#FDE68A"
                        strokeWidth="2.2"
                        markerEnd="url(#flowArrow)"
                      />
                    )}
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Simple plain-language "Who can do what" section */}
          <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
            <div>
              <h2 className="text-sm font-bold text-[#0B3B36] mb-3">
                Simple Rules That Protect Every Farmer
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200/70">
                  <p className="font-bold text-emerald-950">Farmers</p>
                  <p className="mt-1.5 text-emerald-900/80 leading-relaxed">
                    See only your own farm, pump turn, and messages. Ask for water in Odia or English.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-sky-50/80 border border-sky-200/70">
                  <p className="font-bold text-sky-950">Pump Operators</p>
                  <p className="mt-1.5 text-sky-900/80 leading-relaxed">
                    Plan fair pump times, record actual water &amp; power. Past logs can never be erased.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/70">
                  <p className="font-bold text-amber-950">Officers / Viewers</p>
                  <p className="mt-1.5 text-amber-900/80 leading-relaxed">
                    Check village water delivery, shortages, and reports without changing records.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 text-xs text-slate-600">
              <p className="font-semibold text-[#0B3B36]">
                {language === 'or'
                  ? 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପ — ପ୍ରତ୍ୟେକ ଚାଷୀଙ୍କ ପାଇଁ ସ୍ୱଚ୍ଛ ଓ ସମାନ ଜଳ ବଣ୍ଟନ।'
                  : 'Mahanadi Village Project — Fair water turns and clear records for every village farm.'}
              </p>
            </div>
          </div>
        </section>

        {/* Right column: Quick Role Access + Sign In / New User Registration */}
        <section className="lg:col-span-5 bg-white border border-emerald-950/10 rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#0B3B36]">{t.auth.demoQuickAccess}</h2>
            <p className="mt-1 text-xs text-slate-600">
              {language === 'or'
                ? 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପରେ ପ୍ରବେଶ କରିବାକୁ ଆପଣଙ୍କ ଭୂମିକା ବାଛନ୍ତୁ।'
                : 'Tap your role below to open the Mahanadi Village Project right away.'}
            </p>

            <div className="mt-4 space-y-2.5">
              {/* Operator Card Button */}
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('operator@krushjal.demo')}
                className="w-full p-3.5 rounded-xl bg-[#0B3B36] hover:bg-[#115049] text-white text-left flex items-center gap-3.5 transition-all cursor-pointer disabled:opacity-60"
              >
                <span className="w-9 h-9 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                  <Wrench className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold">{t.auth.operatorDemo}</span>
                  <span className="block text-xs text-emerald-100/85 mt-0.5 leading-snug">
                    {t.auth.operatorDesc}
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              </button>

              {/* Farmer Card Button */}
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('FRM-101')}
                className="w-full p-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100/90 border border-emerald-300/80 text-emerald-950 text-left flex items-center gap-3.5 transition-all cursor-pointer disabled:opacity-60"
              >
                <span className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Sprout className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold">{t.auth.farmerDemo}</span>
                  <span className="block text-xs text-emerald-900/80 mt-0.5 leading-snug">
                    {t.auth.farmerDesc}
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              </button>

              {/* Viewer Card Button */}
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('viewer@krushjal.demo')}
                className="w-full p-3.5 rounded-xl bg-sky-50 hover:bg-sky-100/90 border border-sky-300/80 text-sky-950 text-left flex items-center gap-3.5 transition-all cursor-pointer disabled:opacity-60"
              >
                <span className="w-9 h-9 rounded-lg bg-sky-700 text-white flex items-center justify-center shrink-0">
                  <Eye className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold">{t.auth.viewerDemo}</span>
                  <span className="block text-xs text-sky-900/80 mt-0.5 leading-snug">
                    {t.auth.viewerDesc}
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 text-sky-700 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <div className="my-5 border-t border-slate-200" />

            {/* Sign In vs New User Registration Tabs */}
            <div
              className="grid grid-cols-2 gap-1 p-1 bg-emerald-50 border border-emerald-200/80 rounded-xl mb-4"
              role="tablist"
              aria-label="Account access mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login' || mode === 'recover'}
                onClick={() => switchMode('login')}
                className={`px-2.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer text-center leading-tight ${
                  mode !== 'register'
                    ? 'bg-[#0B3B36] text-white shadow-xs'
                    : 'text-emerald-900 hover:bg-white/70'
                }`}
              >
                {t.auth.signInTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`px-2.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer text-center leading-tight inline-flex items-center justify-center gap-1.5 ${
                  mode === 'register'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-emerald-900 hover:bg-white/70'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.auth.registerTab}</span>
              </button>
            </div>

            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#0B3B36]">
                {mode === 'register'
                  ? t.auth.registerHeading
                  : mode === 'recover'
                    ? t.auth.recoverTitle
                    : t.auth.credentialsHeading}
              </h2>
              {mode !== 'register' && (
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'login' ? 'recover' : 'login')}
                  className="text-xs font-semibold text-teal-800 hover:underline cursor-pointer"
                >
                  {mode === 'login' ? t.auth.recoverLink : t.auth.backToLogin}
                </button>
              )}
            </div>

            {error && (
              <div className="mb-3.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-3.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2" role="status">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'register' ? (
              <form onSubmit={handleCredentialsSubmit} className="space-y-3">
                {/* Role selector (Farmer or Officer/Viewer) */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    {language === 'or' ? 'ଆପଣ କିଏ?' : 'Register As'}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegRole('farmer')}
                      className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        regRole === 'farmer'
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Sprout className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>{t.roles.farmer}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegRole('viewer')}
                      className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        regRole === 'viewer'
                          ? 'bg-sky-50 border-sky-600 text-sky-950'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                      <span>{t.roles.viewer}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.fullNameLabel}
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g. Subham Jena"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-contact" className="block text-xs font-semibold text-slate-700 mb-1">
                      {language === 'or' ? 'ଇମେଲ୍ କିମ୍ବା ଲଗଇନ୍ ID' : 'Email or Login ID'}
                    </label>
                    <input
                      id="reg-contact"
                      type="text"
                      required
                      minLength={3}
                      maxLength={80}
                      value={regContact}
                      onChange={(e) => setRegContact(e.target.value)}
                      placeholder="e.g. subham@village.in"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.passwordLabel}
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={6}
                      maxLength={128}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.confirmPasswordLabel}
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      required
                      minLength={6}
                      maxLength={128}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                    />
                  </div>
                </div>

                {regRole === 'farmer' && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-2.5">
                    <p className="text-[11px] font-bold text-emerald-950">
                      {language === 'or'
                        ? 'ଆପଣଙ୍କ ଜମି ବିବରଣୀ (ତୁରନ୍ତ ପାଣି ଅନୁରୋଧ ପାଇଁ)'
                        : 'My Farm Details (so you can ask for water right away)'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <label htmlFor="reg-field" className="block text-[11px] font-medium text-emerald-900 mb-0.5">
                          {language === 'or' ? 'ଜମି / ପ୍ଲଟ୍ ନାମ' : 'Plot Name'}
                        </label>
                        <input
                          id="reg-field"
                          type="text"
                          value={regFieldName}
                          onChange={(e) => setRegFieldName(e.target.value)}
                          placeholder={language === 'or' ? 'ଉଦାହରଣ: Plot A-05' : 'e.g. Plot A-05'}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-area" className="block text-[11px] font-medium text-emerald-900 mb-0.5">
                          {language === 'or' ? 'ଜମି ଆକାର (ହେକ୍ଟର)' : 'Farm Size (ha)'}
                        </label>
                        <input
                          id="reg-area"
                          type="number"
                          min={0.05}
                          max={50}
                          step="any"
                          value={regAreaHa}
                          onChange={(e) => setRegAreaHa(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-zone" className="block text-[11px] font-medium text-emerald-900 mb-0.5">
                          {language === 'or' ? 'କେନାଲ ଜୋନ୍' : 'Canal Zone'}
                        </label>
                        <select
                          id="reg-zone"
                          value={regZone}
                          onChange={(e) => setRegZone(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg"
                        >
                          <option value="Zone A">Zone A</option>
                          <option value="Zone B">Zone B</option>
                          <option value="Zone C">Zone C</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-crop" className="block text-[11px] font-medium text-emerald-900 mb-0.5">
                          {language === 'or' ? 'ମୁଖ୍ୟ ଫସଲ' : 'Main Crop'}
                        </label>
                        <select
                          id="reg-crop"
                          value={regCrop}
                          onChange={(e) => setRegCrop(e.target.value as CropType)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg"
                        >
                          {Object.entries(t.crops).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="reg-soil" className="block text-[11px] font-medium text-emerald-900 mb-0.5">
                          {language === 'or' ? 'ମାଟି ପ୍ରକାର' : 'Soil Type'}
                        </label>
                        <select
                          id="reg-soil"
                          value={regSoil}
                          onChange={(e) => setRegSoil(e.target.value as SoilType)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg"
                        >
                          {Object.entries(t.soils).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{t.auth.createAccountBtn}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleCredentialsSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="login-contact" className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.idLabel}
                  </label>
                  <input
                    id="login-contact"
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="operator@krushjal.demo or FRM-101"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
                  />
                </div>

                {mode === 'login' ? (
                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.passwordLabel}
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="recover-password" className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.newPasswordLabel}
                    </label>
                    <input
                      id="recover-password"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">Village Quick Login IDs:</p>
            <p className="font-mono text-[11px]">operator@krushjal.demo / operator123</p>
            <p className="font-mono text-[11px]">FRM-101 .. FRM-105 / farmer123 · viewer@krushjal.demo / viewer123</p>
          </div>
        </section>
      </main>
    </div>
  );
}
