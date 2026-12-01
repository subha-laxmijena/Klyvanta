import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  CloudRain,
  Droplets,
  Gauge,
  IndianRupee,
  Power,
  Thermometer,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';
import {
  evaluatePumpSafetySimulation,
  getWeeklyTimerVsKlyvantaAudit,
} from '../shared/irrigationEngine';
import type {
  Language,
  PumpSafetySimOutput,
  SimulatorCropStage,
  WeeklySavingsAuditSummary,
} from '../shared/types';

interface PumpSimulatorViewProps {
  language: Language;
}

export function PumpSimulatorView({ language }: PumpSimulatorViewProps) {
  const [moisture, setMoisture] = useState(35);
  const [motorTemp, setMotorTemp] = useState(48);
  const [cropStage, setCropStage] = useState<SimulatorCropStage>('flowering');
  const [rain, setRain] = useState(false);

  const [result, setResult] = useState<PumpSafetySimOutput>(() =>
    evaluatePumpSafetySimulation({
      moisture: 35,
      motor_temp: 48,
      crop_stage: 'flowering',
      rain: false,
    }),
  );
  const [weeklyAudit, setWeeklyAudit] = useState<WeeklySavingsAuditSummary>(() =>
    getWeeklyTimerVsKlyvantaAudit(7),
  );

  // Load weekly benchmark from backend on mount
  useEffect(() => {
    api
      .getWeeklySavingsAudit()
      .then(setWeeklyAudit)
      .catch(() => {
        // fallback already initialized from pure shared engine
      });
  }, []);

  // Update immediately for responsive sliders AND sync with Express backend /api/simulator/analyze
  useEffect(() => {
    const input = {
      moisture,
      motor_temp: motorTemp,
      crop_stage: cropStage,
      rain,
    };
    setResult(evaluatePumpSafetySimulation(input));

    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .analyzePumpSimulator(input)
        .then((res) => {
          if (!cancelled) setResult(res);
        })
        .catch(() => {
          // local engine result already displayed
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [moisture, motorTemp, cropStage, rain]);

  const applyPreset = (preset: 'dry' | 'overheat' | 'rain' | 'wet') => {
    if (preset === 'dry') {
      setMoisture(32);
      setMotorTemp(48);
      setCropStage('flowering');
      setRain(false);
    } else if (preset === 'overheat') {
      setMoisture(30);
      setMotorTemp(82);
      setCropStage('flowering');
      setRain(false);
    } else if (preset === 'rain') {
      setMoisture(34);
      setMotorTemp(46);
      setCropStage('vegetative');
      setRain(true);
    } else {
      setMoisture(62);
      setMotorTemp(44);
      setCropStage('vegetative');
      setRain(false);
    }
  };

  const bannerTheme = {
    danger: {
      box: 'bg-gradient-to-r from-red-700 to-rose-700 text-white border-red-800',
      badge: 'bg-white text-red-800',
      subText: 'text-red-100',
      icon: AlertOctagon,
    },
    info: {
      box: 'bg-gradient-to-r from-sky-700 to-cyan-700 text-white border-sky-800',
      badge: 'bg-white text-sky-900',
      subText: 'text-sky-100',
      icon: CloudRain,
    },
    success: {
      box: 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white border-emerald-800',
      badge: 'bg-amber-300 text-[#0B3B36]',
      subText: 'text-emerald-100',
      icon: Power,
    },
    neutral: {
      box: 'bg-gradient-to-r from-[#0B3B36] to-[#115E59] text-white border-[#0B3B36]',
      badge: 'bg-emerald-200 text-[#0B3B36]',
      subText: 'text-emerald-100',
      icon: CheckCircle2,
    },
  }[result.status_tone];

  const BannerIcon = bannerTheme.icon;

  const actionLabel =
    language === 'or'
      ? result.pump_action === 'EMERGENCY STOP'
        ? 'ତୁରନ୍ତ ପମ୍ପ ବନ୍ଦ କରନ୍ତୁ (EMERGENCY STOP)'
        : result.pump_action === 'TURN ON'
          ? 'ପମ୍ପ ଚାଲୁ କରନ୍ତୁ (TURN ON)'
          : 'ପମ୍ପ ବନ୍ଦ ରଖନ୍ତୁ (KEEP OFF)'
      : result.pump_action;

  const isOverheat = motorTemp >= 75;
  const isDry = moisture < 40;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            {language === 'or'
              ? 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପ · ଗ୍ରାମ ୱେବସାଇଟ୍'
              : 'Mahanadi Village Project · Village Website'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B3B36] mt-0.5">
            {language === 'or'
              ? 'ଲାଇଭ୍ ପମ୍ପ ସୁରକ୍ଷା ସିମୁଲେଟର ଓ ସାପ୍ତାହିକ ସଞ୍ଚୟ'
              : 'Live Pump Safety Simulator & Weekly Savings'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {language === 'or'
              ? 'ମାଟିର ଆର୍ଦ୍ରତା, ମୋଟର ତାପମାତ୍ରା ଓ ବର୍ଷା ବଦଳାଇ ଦେଖନ୍ତୁ KRUSHJAL କିପରି ସଠିକ୍ ପରାମର୍ଶ ଦିଏ।'
              : 'Move the sliders below to see how KRUSHJAL protects the pump motor, skips rain days, and saves electricity vs an old fixed timer.'}
          </p>
        </div>
      </div>

      {/* Live Color-Coded KRUSHJAL Recommendation Banner */}
      <section
        aria-live="polite"
        className={`rounded-2xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xs transition-colors ${bannerTheme.box}`}
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <BannerIcon className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-wide opacity-90">
                {language === 'or' ? 'KRUSHJAL ପରାମର୍ଶ' : 'KRUSHJAL Recommendation'}
              </span>
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold tracking-wide ${bannerTheme.badge}`}>
                {actionLabel}
              </span>
            </div>
            <p className="text-sm sm:text-base font-medium leading-relaxed">
              {language === 'or' ? result.message_or : result.message_en}
            </p>
          </div>
        </div>

        <div className="md:text-right shrink-0 bg-black/15 rounded-xl px-4 py-3 border border-white/15">
          <p className={`text-[11px] font-medium ${bannerTheme.subText}`}>
            {language === 'or' ? 'ପରାମର୍ଶିତ ପମ୍ପ ସମୟ' : 'Recommended Run Time'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">
            {result.duration_min} {language === 'or' ? 'ମିନିଟ୍' : 'mins'}
          </p>
        </div>
      </section>

      {/* 4 Live Sensor & Savings KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className={`bg-white rounded-2xl p-5 border ${
            isDry ? 'border-amber-300' : 'border-emerald-200/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-900">
              {language === 'or' ? 'ମାଟିର ଆର୍ଦ୍ରତା' : 'Soil Moisture'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className={`mt-2.5 text-2xl font-bold font-mono tabular-nums ${isDry ? 'text-amber-700' : 'text-emerald-800'}`}>
            {moisture}%
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {language === 'or' ? 'ଉତ୍ତମ ସ୍ତର: 45% – 65%' : 'Healthy range: 45% – 65%'}
          </p>
        </div>

        <div
          className={`bg-white rounded-2xl p-5 border ${
            isOverheat ? 'border-red-300 bg-red-50/30' : 'border-emerald-950/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs font-semibold ${isOverheat ? 'text-red-900' : 'text-slate-700'}`}>
              {language === 'or' ? 'ମୋଟର ତାପମାତ୍ରା' : 'Motor Temperature'}
            </p>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isOverheat ? 'bg-red-100 text-red-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <Thermometer className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p
            className={`mt-2.5 text-2xl font-bold font-mono tabular-nums ${
              isOverheat ? 'text-red-700' : 'text-[#0B3B36]'
            }`}
          >
            {motorTemp}°C
          </p>
          <p className={`mt-1 text-xs ${isOverheat ? 'text-red-700 font-semibold' : 'text-slate-600'}`}>
            {isOverheat
              ? language === 'or'
                ? 'ବିପଦ! 75°C ରୁ ଅଧିକ'
                : 'Danger! Above 75°C safe limit'
              : language === 'or'
                ? 'ସୁରକ୍ଷିତ ସୀମା: 75°C ରୁ କମ୍'
                : 'Safe limit: below 75°C'}
          </p>
        </div>

        <div className="bg-white border border-sky-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-sky-900">
              {language === 'or' ? 'ଆଜି ବଞ୍ଚିଥିବା ପାଣି' : "Today's Water Saved"}
            </p>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-sky-800">
            {result.water_saved_l.toLocaleString()} L
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {language === 'or' ? 'ପୁରୁଣା ଫିକ୍ସଡ୍ ଟାଇମର ତୁଳନାରେ' : 'Compared to old fixed timer'}
          </p>
        </div>

        <div className="bg-white border border-amber-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-900">
              {language === 'or' ? 'ଆଜି ବିଜୁଳି ବିଲ୍ ସଞ୍ଚୟ' : 'Power Bill Saved Today'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <IndianRupee className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-amber-800">
            ₹{result.money_saved_inr}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {language === 'or' ? 'ଆନୁମାନିକ ଦୈନିକ ସଞ୍ଚୟ' : "Today's rough demo estimate"}
          </p>
        </div>
      </div>

      {/* Main Split: Live IoT Sensor Simulator + Weekly Timer vs Klyvanta Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Live IoT Sensor Simulator Controls */}
        <section className="lg:col-span-5 bg-white border border-emerald-200 rounded-2xl p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-[#0B3B36]">
              <Activity className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              <h2 className="text-base font-bold">
                {language === 'or'
                  ? 'ଲାଇଭ୍ ସେନ୍ସର ସିମୁଲେଟର (ଡେମୋ)'
                  : 'Live IoT Sensor Simulator (Demo Mode)'}
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'or'
                ? 'ଏକ କ୍ଲିକ୍ ପରିସ୍ଥିତି ବାଛନ୍ତୁ କିମ୍ବା ତଳ ସ୍ଲାଇଡର୍ ଘୁଞ୍ଚାଇ ପରୀକ୍ଷା କରନ୍ତୁ:'
                : 'Tap a quick scenario or slide any sensor control below to test KRUSHJAL live:'}
            </p>
          </div>

          {/* 1-Click Scenario Presets */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => applyPreset('dry')}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100 cursor-pointer text-left transition-colors"
            >
              {language === 'or' ? 'ଶୁଖିଲା ଫୁଲ ଫସଲ' : 'Dry Flowering Crop'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('overheat')}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-red-50 text-red-900 border border-red-200 hover:bg-red-100 cursor-pointer text-left transition-colors"
            >
              {language === 'or' ? 'ମୋଟର ଗରମ (82°C)' : 'Motor Overheat (82°C)'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('rain')}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-sky-50 text-sky-900 border border-sky-200 hover:bg-sky-100 cursor-pointer text-left transition-colors"
            >
              {language === 'or' ? 'ବର୍ଷା ଆସୁଛି' : 'Rain Expected'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('wet')}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-teal-50 text-teal-900 border border-teal-200 hover:bg-teal-100 cursor-pointer text-left transition-colors"
            >
              {language === 'or' ? 'ଓଦା ମାଟି (62%)' : 'Moist Soil (62%)'}
            </button>
          </div>

          {/* 1. Soil Moisture Slider */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-moisture" className="font-semibold text-emerald-950">
                {language === 'or' ? '୧. ମାଟିର ଆର୍ଦ୍ରତା (Soil Moisture)' : '1. Soil Moisture'}
              </label>
              <span className="font-mono font-bold text-emerald-800 tabular-nums">{moisture}%</span>
            </div>
            <input
              id="sim-moisture"
              type="range"
              min={10}
              max={90}
              value={moisture}
              onChange={(e) => setMoisture(Number(e.target.value))}
              className="w-full accent-emerald-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>10% (Very dry)</span>
              <span>40% trigger</span>
              <span>90% (Wet)</span>
            </div>
          </div>

          {/* 2. Motor Temperature Slider */}
          <div
            className={`p-4 rounded-xl border space-y-2 transition-colors ${
              isOverheat ? 'bg-red-50/70 border-red-300' : 'bg-amber-50/60 border-amber-200/80'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="sim-temp"
                className={`font-semibold ${isOverheat ? 'text-red-950' : 'text-amber-950'}`}
              >
                {language === 'or' ? '୨. ମୋଟର ତାପମାତ୍ରା (Motor Temp)' : '2. Motor Temperature'}
              </label>
              <span
                className={`font-mono font-bold tabular-nums ${
                  isOverheat ? 'text-red-700' : 'text-amber-800'
                }`}
              >
                {motorTemp}°C
              </span>
            </div>
            <input
              id="sim-temp"
              type="range"
              min={30}
              max={95}
              value={motorTemp}
              onChange={(e) => setMotorTemp(Number(e.target.value))}
              className={`w-full cursor-pointer ${isOverheat ? 'accent-red-700' : 'accent-amber-600'}`}
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>30°C (Cool)</span>
              <span className="text-red-700 font-medium">75°C stop limit</span>
              <span>95°C (Hot)</span>
            </div>
          </div>

          {/* 3. Crop Growth Stage */}
          <div className="space-y-1.5 text-xs">
            <label htmlFor="sim-stage" className="block font-semibold text-slate-800">
              {language === 'or' ? '୩. ଫସଲର ବୃଦ୍ଧି ଅବସ୍ଥା' : '3. Crop Growth Stage'}
            </label>
            <select
              id="sim-stage"
              value={cropStage}
              onChange={(e) => setCropStage(e.target.value as SimulatorCropStage)}
              className="w-full px-3.5 py-2.5 border border-emerald-950/15 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            >
              <option value="vegetative">
                {language === 'or'
                  ? 'ଗଛ ବଢ଼ୁଛି — Vegetative (60 min run)'
                  : 'Growing Leaves — Vegetative (60 min run)'}
              </option>
              <option value="flowering">
                {language === 'or'
                  ? 'ଫୁଲ / ଦାନା ଅବସ୍ଥା — Flowering (ଅଧିକ ଦରକାର · 90 min)'
                  : 'Flowering / Grain Filling — High Need (90 min run)'}
              </option>
              <option value="harvest">
                {language === 'or'
                  ? 'ଅମଳ ନିକଟ — Near Harvest (60 min run)'
                  : 'Near Harvest — Late Stage (60 min run)'}
              </option>
            </select>
          </div>

          {/* 4. Weather Forecast Rain Toggle */}
          <label
            htmlFor="sim-rain"
            className={`flex items-center justify-between gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
              rain ? 'bg-sky-50 border-sky-300' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <CloudRain className={`w-5 h-5 shrink-0 ${rain ? 'text-sky-700' : 'text-slate-500'}`} aria-hidden="true" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">
                  {language === 'or' ? '୪. ବର୍ଷା ପୂର୍ବାନୁମାନ (Rain Expected)' : '4. Weather Forecast: Rain Expected'}
                </p>
                <p className="text-slate-600 mt-0.5">
                  {language === 'or'
                    ? 'ଚାଲୁ କଲେ KRUSHJAL ପାଣି ଓ ବିଜୁଳି ବଞ୍ଚାଇବାକୁ ପମ୍ପ ବନ୍ଦ ପରାମର୍ଶ ଦେବ।'
                    : 'Turn on to see KRUSHJAL skip watering and save power before rainfall.'}
                </p>
              </div>
            </div>
            <input
              id="sim-rain"
              type="checkbox"
              checked={rain}
              onChange={(e) => setRain(e.target.checked)}
              className="w-5 h-5 accent-sky-700 rounded cursor-pointer shrink-0"
            />
          </label>
        </section>

        {/* Right: Weekly Water & Energy Audit (Old Fixed Timer vs KRUSHJAL Schedule) */}
        <section className="lg:col-span-7 bg-white border border-emerald-950/10 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-600" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0B3B36]">
                {language === 'or'
                  ? 'ସାପ୍ତାହିକ ବିଜୁଳି ଓ ପାଣି ସଞ୍ଚୟ (ପୁରୁଣା ଟାଇମର ବନାମ KRUSHJAL)'
                  : 'Weekly Water & Power Audit (Old Fixed Timer vs KRUSHJAL)'}
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'or'
                ? 'ଲାଲ ରଙ୍ଗ ପୁରୁଣା ଫିକ୍ସଡ୍ ଟାଇମର (ପ୍ରତିଦିନ 45 kWh) ଓ ସବୁଜ ରଙ୍ଗ KRUSHJAL ସ୍ମାର୍ଟ ପାଳି ଦେଖାଏ — ବୁଧବାର ଓ ଶନିବାର ବର୍ଷା ପାଇଁ 0 kWh!'
                : 'Red bars show a fixed daily timer (45 kWh/day regardless of rain). Green bars show KRUSHJAL tuning runtime and skipping rain days (Wed & Sat at 0 kWh).'}
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyAudit.days} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 12, fill: '#334155' }} unit=" kWh" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="fixed_timer_kwh"
                  name="Old Fixed Timer (kWh)"
                  fill="#EF4444"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="klyvanta_kwh"
                  name="KRUSHJAL Smart Schedule (kWh)"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Weekly Totals & Savings Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-emerald-950/10">
            <div className="p-3.5 rounded-xl bg-red-50/60 border border-red-200/80">
              <p className="text-[11px] font-medium text-red-900">
                {language === 'or' ? 'ପୁରୁଣା ଫିକ୍ସଡ୍ ଟାଇମର' : 'Old Fixed Timer'}
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-red-800 mt-0.5">
                {weeklyAudit.total_fixed_kwh} kWh/wk
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
              <p className="text-[11px] font-medium text-emerald-900">
                {language === 'or' ? 'KRUSHJAL ସ୍ମାର୍ଟ ପାଳି' : 'KRUSHJAL Schedule'}
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
                {weeklyAudit.total_klyvanta_kwh} kWh/wk
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
              <p className="text-[11px] font-medium text-amber-900">
                {language === 'or' ? 'ସାପ୍ତାହିକ ସଞ୍ଚୟ (ଆନୁମାନିକ)' : 'Weekly Power & Cost Saved'}
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-amber-900 mt-0.5">
                {weeklyAudit.total_saved_kwh} kWh · ~₹{weeklyAudit.est_weekly_money_saved_inr}
              </p>
              <p className="text-[11px] text-amber-800 font-medium">
                {weeklyAudit.savings_pct}% less power (demo benchmark)
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
