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
  Sliders,
  AlertTriangle,
  Printer,
  Download,
  RefreshCw,
  Droplets,
  Sprout,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { m3PerHourToLitersPerMin } from '../shared/irrigationEngine';
import { downloadCsv } from '../utils/csv';
import { WeatherForecastWidget } from './WeatherForecastWidget';
import type { AuthUser, DashboardPayload, Language } from '../shared/types';

interface DashboardViewProps {
  user: AuthUser;
  language: Language;
  onNavigate: (tab: string) => void;
}

export function DashboardView({ user, language, onNavigate }: DashboardViewProps) {
  const t = TRANSLATIONS[language];
  const isOperator = user.role === 'operator';
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingConfig, setEditingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [cfg, setCfg] = useState({
    available_volume_m3: 480,
    rated_flow_m3_h: 45,
    motor_power_kw: 15,
    efficiency_factor: 0.85,
    max_hours_day: 10,
    operating_start_hour: 6,
    operating_end_hour: 18,
    distribution_zones: 'Zone A, Zone B, Zone C',
  });

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await api.getDashboard(1);
      setData(payload);
      setCfg({
        available_volume_m3: payload.scheme.available_volume_m3,
        rated_flow_m3_h: payload.pump.rated_flow_m3_h,
        motor_power_kw: payload.pump.motor_power_kw,
        efficiency_factor: payload.pump.efficiency_factor,
        max_hours_day: payload.pump.max_hours_day,
        operating_start_hour: payload.pump.operating_start_hour,
        operating_end_hour: payload.pump.operating_end_hour,
        distribution_zones: payload.pump.distribution_zones,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigMsg(null);
    setError(null);
    try {
      await api.updateSchemeConfig(1, cfg);
      setEditingConfig(false);
      setConfigMsg('Canal water and pump settings saved. This change is recorded in the permanent history.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleExportSummary = () => {
    if (!data?.latest_schedule) return;
    const headers = [
      'Rank',
      'Farmer Code',
      'Farmer Name',
      'Zone',
      'Crop',
      'Start',
      'End',
      'Promised m3',
      'Delivered m3',
      'Planned kWh (Est)',
      'Actual kWh',
      'Variance %',
      'Needs Check',
    ];
    const rows = data.latest_schedule.slots.map((s) => [
      s.priority_rank,
      s.farmer_code,
      s.farmer_name,
      s.zone,
      s.crop,
      s.start_at,
      s.end_at,
      s.allocated_m3,
      s.reading?.actual_volume_m3 ?? '',
      s.planned_kwh,
      s.reading?.kwh ?? '',
      s.reading?.variance_pct ?? '',
      s.reading?.exception_flag ? 'YES' : 'NO',
    ]);
    downloadCsv(`krushjal-village-water-summary-${data.latest_schedule.date}.csv`, headers, rows);
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-emerald-900/10 rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 bg-white border border-emerald-950/10 rounded-2xl" />
          ))}
        </div>
        <div className="h-72 bg-white border border-emerald-950/10 rounded-2xl" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const chartData = (data.latest_schedule?.slots ?? []).map((s) => ({
    name: `${s.farmer_code}`,
    farmer: s.farmer_name,
    Promised: s.allocated_m3,
    Delivered: s.reading ? s.reading.actual_volume_m3 : 0,
  }));

  const varianceIsAlert = Math.abs(data.kpis.planned_vs_actual_variance_pct) > 15;
  const usedWaterPct = Math.min(
    100,
    Math.round((data.kpis.total_planned_m3 / Math.max(1, data.scheme.available_volume_m3)) * 100),
  );
  const remainingWater = Math.max(
    0,
    Number((data.scheme.available_volume_m3 - data.kpis.total_planned_m3).toFixed(1)),
  );

  return (
    <div className="space-y-6">
      {/* Engaging Village Water Hero Card with Visual Water Tank Bar */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0B3B36] via-[#0F524C] to-[#0E7490] text-white p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-amber-200">
              {data.scheme.district} · {data.scheme.village} · {t.common.demoLabel}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
              {t.dashboard.heading}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/85 mt-1">
              {data.scheme.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={loadDashboard}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.common.refresh}</span>
            </button>
            <button
              type="button"
              onClick={handleExportSummary}
              className="px-3.5 py-2 text-xs font-semibold text-[#0B3B36] bg-amber-300 hover:bg-amber-200 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.common.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.common.printReport}</span>
            </button>
          </div>
        </div>

        {/* Visual Canal Water Tank Meter */}
        <div className="mt-6 pt-5 border-t border-white/15">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
            <span className="font-semibold text-emerald-50">
              {language === 'or'
                ? 'ଆଜିର କେନାଲ ପାଣି ବ୍ୟବହାର ମିଟର'
                : 'Today’s Canal Water Tank — How Much Is Planned for Farms'}
            </span>
            <span className="font-mono tabular-nums text-amber-200 font-semibold">
              {data.kpis.total_planned_m3} m³ planned of {data.scheme.available_volume_m3} m³ ({usedWaterPct}%) · {remainingWater} m³ spare
            </span>
          </div>
          <div className="h-3.5 w-full bg-black/25 rounded-full overflow-hidden">
            <div
              style={{ width: `${usedWaterPct}%` }}
              className="h-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-300 rounded-full transition-all duration-300"
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800" role="alert">
          {error}
        </div>
      )}
      {configMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{configMsg}</span>
        </div>
      )}

      {/* Color-Coded 4-KPI Strip (Blue=Water, Green=Farms, Red/Green=Shortage, Amber=Power) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Canal Blue */}
        <div className="bg-white border border-sky-200/80 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-sky-900">{t.dashboard.sourceWater}</p>
            <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-[#0B3B36]">
            {data.scheme.available_volume_m3} <span className="text-sm font-normal text-slate-500">m³</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            Pump hours {data.scheme.operating_window_start}–{data.scheme.operating_window_end}
          </p>
        </div>

        {/* Paddy Emerald */}
        <div className="bg-white border border-emerald-200/80 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-900">{t.dashboard.allocationFulfilment}</p>
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-emerald-800">
            {data.kpis.allocation_fulfilment_pct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {data.farmers_count} farmers · {data.requests_summary.total} water requests
          </p>
        </div>

        {/* Red Alert or Green Nominal */}
        <div
          className={`bg-white rounded-2xl p-5 flex flex-col justify-between border ${
            varianceIsAlert ? 'border-red-200' : 'border-emerald-200/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs font-semibold ${varianceIsAlert ? 'text-red-900' : 'text-emerald-900'}`}>
              {t.dashboard.plannedVsActual}
            </p>
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                varianceIsAlert ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {varianceIsAlert ? (
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
          </div>
          <p
            className={`mt-3 text-2xl font-bold font-mono tabular-nums ${
              varianceIsAlert ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {data.kpis.planned_vs_actual_variance_pct > 0 ? '+' : ''}
            {data.kpis.planned_vs_actual_variance_pct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-600">
            {data.kpis.exception_count > 0
              ? `${data.kpis.exception_count} farm turn(s) need checking`
              : 'All farms received promised water'}
          </p>
        </div>

        {/* Harvest Amber Power */}
        <div className="bg-white border border-amber-200/90 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-900">{t.dashboard.specificEnergy}</p>
            <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-amber-900">
            {data.kpis.kwh_per_m3} <span className="text-sm font-normal text-slate-500">kWh/m³</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {t.common.roughEstimate} · {data.kpis.total_planned_kwh} kWh today
          </p>
        </div>
      </div>

      {/* Main 2-column grid: Promised vs Delivered Water Chart + Sunlit Weather Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-emerald-950/10 rounded-2xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0B3B36]">{t.dashboard.chartPlannedVsActual}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare dark green (promised share) with bright blue (water actually delivered).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scheduler')}
              className="px-3.5 py-2 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-xl whitespace-nowrap shrink-0 cursor-pointer no-print transition-colors"
            >
              See Pump Timings →
            </button>
          </div>

          <div className="flex-1 min-h-[300px] w-full pt-2">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} unit=" m³" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Promised" name="Promised Water (m³)" fill="#0B3B36" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Delivered" name="Actual Delivered (m³)" fill="#0284C7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No pump schedule made yet.
              </div>
            )}
          </div>
        </div>

        {/* Real-Time 3-Day Precipitation & Irrigation Forecast Widget */}
        <div className="lg:col-span-4 flex flex-col">
          <WeatherForecastWidget initialWeather={data.weather} language={language} />
        </div>
      </div>

      {/* Bottom 2-column grid: Pump & Canal Details + Water Issues to Check / Village Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-white border border-emerald-950/10 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <Sliders className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold text-[#0B3B36]">{t.dashboard.pumpAndSource}</h2>
            </div>
            {isOperator ? (
              <button
                type="button"
                onClick={() => setEditingConfig(!editingConfig)}
                className="px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg cursor-pointer no-print transition-colors"
              >
                {editingConfig ? t.common.cancel : t.dashboard.editConfig}
              </button>
            ) : (
              <span className="text-xs text-slate-500">{t.common.readOnlyBadge}</span>
            )}
          </div>

          {!editingConfig ? (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Village Pump</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{data.pump.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Water Source</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{data.scheme.source_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pump Water Speed</dt>
                <dd className="font-mono tabular-nums font-semibold text-sky-900 mt-0.5">
                  {data.pump.rated_flow_m3_h} m³/h ({m3PerHourToLitersPerMin(data.pump.rated_flow_m3_h)} L/min)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Motor Power</dt>
                <dd className="font-mono tabular-nums font-semibold text-amber-900 mt-0.5">
                  {data.pump.motor_power_kw} kW · Eff {data.pump.efficiency_factor}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Safe Pump Hours</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                  {data.scheme.operating_window_start}–{data.scheme.operating_window_end} · Max {data.pump.max_hours_day} h/day
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Farm Areas Covered</dt>
                <dd className="font-semibold text-emerald-900 mt-0.5">{data.pump.distribution_zones}</dd>
              </div>
            </dl>
          ) : (
            <form onSubmit={handleSaveConfig} className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="cfg-vol" className="block text-slate-700 font-medium mb-1">Water Ready Today (m³)</label>
                <input
                  id="cfg-vol"
                  type="number"
                  min={20}
                  max={50000}
                  step="any"
                  value={cfg.available_volume_m3}
                  onChange={(e) => setCfg({ ...cfg, available_volume_m3: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-flow" className="block text-slate-700 font-medium mb-1">Pump Speed (m³/hour)</label>
                <input
                  id="cfg-flow"
                  type="number"
                  min={1}
                  max={1000}
                  step="any"
                  value={cfg.rated_flow_m3_h}
                  onChange={(e) => setCfg({ ...cfg, rated_flow_m3_h: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-kw" className="block text-slate-700 font-medium mb-1">Motor Power (kW)</label>
                <input
                  id="cfg-kw"
                  type="number"
                  min={1}
                  max={500}
                  step="any"
                  value={cfg.motor_power_kw}
                  onChange={(e) => setCfg({ ...cfg, motor_power_kw: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-eff" className="block text-slate-700 font-medium mb-1">Motor Efficiency (0.4–1.0)</label>
                <input
                  id="cfg-eff"
                  type="number"
                  min={0.4}
                  max={1}
                  step="any"
                  value={cfg.efficiency_factor}
                  onChange={(e) => setCfg({ ...cfg, efficiency_factor: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-maxh" className="block text-slate-700 font-medium mb-1">Max Pump Hours / Day</label>
                <input
                  id="cfg-maxh"
                  type="number"
                  min={1}
                  max={24}
                  value={cfg.max_hours_day}
                  onChange={(e) => setCfg({ ...cfg, max_hours_day: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-zones" className="block text-slate-700 font-medium mb-1">Farm Areas (Zones)</label>
                <input
                  id="cfg-zones"
                  type="text"
                  value={cfg.distribution_zones}
                  onChange={(e) => setCfg({ ...cfg, distribution_zones: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingConfig(false)}
                  className="px-3.5 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-4 py-2 font-semibold bg-[#0B3B36] text-white rounded-lg hover:bg-[#115049] cursor-pointer disabled:opacity-60"
                >
                  {t.dashboard.saveConfig}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Water Issues to Check & Village Messages */}
        <div className="lg:col-span-6 bg-white border border-emerald-950/10 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold text-[#0B3B36]">{t.dashboard.recentExceptions}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="px-3 py-1.5 text-xs font-semibold text-red-900 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer no-print transition-colors"
            >
              Open Full Check →
            </button>
          </div>

          {data.recent_exceptions.length === 0 ? (
            <p className="text-sm text-emerald-800 bg-emerald-50 rounded-xl p-4">
              Every recorded pump turn delivered water within safe limits. No issues found.
            </p>
          ) : (
            <div className="space-y-3">
              {data.recent_exceptions.map((ex) => (
                <div key={ex.slot_id} className="p-3.5 rounded-xl bg-red-50/75 border border-red-200/80">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-900">
                      Turn #{ex.slot_id} · {ex.farmer_code} ({ex.farmer_name})
                    </span>
                    <span className="font-mono tabular-nums font-bold text-red-700">
                      {ex.variance_pct > 0 ? '+' : ''}{ex.variance_pct}% ({ex.actual_m3} / {ex.planned_m3} m³)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-red-900">{ex.exception_reason}</p>
                  {ex.operator_note && (
                    <p className="mt-1 text-xs text-slate-700">Operator note: {ex.operator_note}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-slate-200">
            <h3 className="text-xs font-bold text-slate-700 mb-2.5">{t.dashboard.notices}</h3>
            <div className="space-y-2.5">
              {data.notices.slice(0, 3).map((n) => (
                <div key={n.id} className="text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">
                    {language === 'or' ? n.title_or : n.title_en}
                  </p>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {language === 'or' ? n.body_or : n.body_en}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
