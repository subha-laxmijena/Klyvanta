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
import { CloudRain, Sliders, AlertTriangle, Printer, Download, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { m3PerHourToLitersPerMin } from '../shared/irrigationEngine';
import { downloadCsv } from '../utils/csv';
import type { AuthUser, DashboardPayload, Language, WeatherAdvisory } from '../shared/types';

interface DashboardViewProps {
  user: AuthUser;
  language: Language;
  onNavigate: (tab: string) => void;
}

export function DashboardView({ user, language, onNavigate }: DashboardViewProps) {
  const t = TRANSLATIONS[language];
  const isOperator = user.role === 'operator';
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [weather, setWeather] = useState<WeatherAdvisory | null>(null);
  const [district, setDistrict] = useState('cuttack');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pump/source configuration editor state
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
      setWeather(payload.weather);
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

  const handleDistrictChange = async (loc: string) => {
    setDistrict(loc);
    try {
      const w = await api.getWeather(loc);
      setWeather(w);
    } catch {
      // retain existing weather advisory
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigMsg(null);
    setError(null);
    try {
      await api.updateSchemeConfig(1, cfg);
      setEditingConfig(false);
      setConfigMsg('Scheme source water and pump settings updated and logged to audit trail.');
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
      'Planned m3',
      'Actual m3',
      'Planned kWh (Est)',
      'Actual kWh',
      'Variance %',
      'Exception',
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
    downloadCsv(`klyvanta-scheme-summary-${data.latest_schedule.date}.csv`, headers, rows);
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-slate-200 rounded w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const chartData = (data.latest_schedule?.slots ?? []).map((s) => ({
    name: `${s.farmer_code}`,
    farmer: s.farmer_name,
    Planned: s.allocated_m3,
    Actual: s.reading ? s.reading.actual_volume_m3 : 0,
  }));

  const varianceIsAlert = Math.abs(data.kpis.planned_vs_actual_variance_pct) > 15;

  return (
    <div className="space-y-6">
      {/* Page title and actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            {data.scheme.district} · {data.scheme.village} · {t.common.demoLabel}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-0.5">
            {data.scheme.name}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={loadDashboard}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.common.refresh}</span>
          </button>
          <button
            type="button"
            onClick={handleExportSummary}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.common.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.common.printReport}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800" role="alert">
          {error}
        </div>
      )}
      {configMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800" role="status">
          {configMsg}
        </div>
      )}

      {/* Full-width 4-KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.sourceWater}</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0F2A3D]">
            {data.scheme.available_volume_m3} <span className="text-sm font-normal text-slate-500">m³</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Allocated: {data.kpis.total_planned_m3} m³ · Window {data.scheme.operating_window_start}–{data.scheme.operating_window_end}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.allocationFulfilment}</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0F2A3D]">
            {data.kpis.allocation_fulfilment_pct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {data.farmers_count} farmers · {data.requests_summary.total} requests ({data.requests_summary.pending} pending)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.plannedVsActual}</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              varianceIsAlert ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {data.kpis.planned_vs_actual_variance_pct > 0 ? '+' : ''}
            {data.kpis.planned_vs_actual_variance_pct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.kpis.exception_count > 0
              ? `${data.kpis.exception_count} exception(s) flagged`
              : 'All recorded slots within ±15%'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.specificEnergy}</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0F2A3D]">
            {data.kpis.kwh_per_m3} <span className="text-sm font-normal text-slate-500">kWh/m³</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {t.common.roughEstimate} · Planned {data.kpis.total_planned_kwh} kWh
          </p>
        </div>
      </div>

      {/* Main 2-column grid: Planned vs Actual Chart + Weather Advisory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F2A3D]">{t.dashboard.chartPlannedVsActual}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Schedule #{data.latest_schedule?.id ?? '—'} · {data.latest_schedule?.date ?? 'No schedule'} ·{' '}
                {data.latest_schedule?.algorithm_version ?? ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scheduler')}
              className="text-xs font-medium text-cyan-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer no-print"
            >
              Open Pump Schedule →
            </button>
          </div>

          <div className="h-64 w-full mt-auto">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} unit=" m³" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Planned" name="Planned Allocation (m³)" fill="#0F2A3D" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" name="Recorded Actual (m³)" fill="#0E7490" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No pump schedule generated yet.
              </div>
            )}
          </div>
        </div>

        {/* Weather Advisory Panel */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CloudRain className="w-4 h-4 text-cyan-800" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[#0F2A3D]">{t.dashboard.weatherAdvisory}</h2>
              </div>
              <select
                aria-label="Select Odisha district"
                value={district}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white text-slate-700"
              >
                <option value="cuttack">Cuttack</option>
                <option value="puri">Puri</option>
                <option value="sambalpur">Sambalpur</option>
                <option value="khordha">Khordha</option>
                <option value="balasore">Balasore</option>
              </select>
            </div>

            {weather && (
              <>
                <p className="mt-2 text-xs text-slate-500">
                  {weather.location} · Updated {new Date(weather.fetched_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 py-3 border-y border-slate-200 text-center">
                  <div>
                    <p className="text-[11px] text-slate-500">Ref. ETo</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#0F2A3D] whitespace-nowrap mt-0.5">
                      {weather.eto_mm_day} <span className="text-[10px] font-normal text-slate-500">mm/d</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">24h Rain</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-cyan-800 whitespace-nowrap mt-0.5">
                      {weather.expected_rain_24h_mm} <span className="text-[10px] font-normal text-slate-500">mm</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Temp · RH</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#0F2A3D] whitespace-nowrap mt-0.5">
                      {weather.temperature_c}°C <span className="text-[10px] font-normal text-slate-500">{weather.humidity_pct}%</span>
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-700 leading-relaxed">
                  {language === 'or' ? weather.advisory_or : weather.advisory_en}
                </p>

                <div className="mt-4 space-y-1.5">
                  {weather.daily_forecast.map((d) => (
                    <div key={d.day} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                      <span className="font-medium text-slate-700">{d.day}</span>
                      <span className="text-slate-500">{language === 'or' ? d.condition_or : d.condition_en}</span>
                      <span className="font-mono tabular-nums text-slate-700">
                        {d.rain_mm} mm · {d.temp_max_c}°C
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <p className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500">
            Source: {weather?.source}. Forecasts are advisory only; operator review required.
          </p>
        </div>
      </div>

      {/* Bottom 2-column grid: Pump & Source Config + Flagged Exceptions / Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-800" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#0F2A3D]">{t.dashboard.pumpAndSource}</h2>
            </div>
            {isOperator ? (
              <button
                type="button"
                onClick={() => setEditingConfig(!editingConfig)}
                className="text-xs font-medium text-cyan-800 hover:underline cursor-pointer no-print"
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
                <dt className="text-xs text-slate-500">Pump Asset</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{data.pump.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Water Source</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{data.scheme.source_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Rated Discharge Flow</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {data.pump.rated_flow_m3_h} m³/h ({m3PerHourToLitersPerMin(data.pump.rated_flow_m3_h)} L/min)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Motor Power &amp; Efficiency</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {data.pump.motor_power_kw} kW · PF/Eff {data.pump.efficiency_factor}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Operating Window &amp; Limit</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {data.scheme.operating_window_start}–{data.scheme.operating_window_end} · Max {data.pump.max_hours_day} h/day
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Distribution Zones</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{data.pump.distribution_zones}</dd>
              </div>
            </dl>
          ) : (
            <form onSubmit={handleSaveConfig} className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="cfg-vol" className="block text-slate-600 mb-1">Daily Source Water (m³)</label>
                <input
                  id="cfg-vol"
                  type="number"
                  min={20}
                  max={50000}
                  value={cfg.available_volume_m3}
                  onChange={(e) => setCfg({ ...cfg, available_volume_m3: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-flow" className="block text-slate-600 mb-1">Rated Flow (m³/hour)</label>
                <input
                  id="cfg-flow"
                  type="number"
                  min={1}
                  max={1000}
                  step="0.5"
                  value={cfg.rated_flow_m3_h}
                  onChange={(e) => setCfg({ ...cfg, rated_flow_m3_h: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-kw" className="block text-slate-600 mb-1">Motor Nameplate Power (kW)</label>
                <input
                  id="cfg-kw"
                  type="number"
                  min={1}
                  max={500}
                  step="0.5"
                  value={cfg.motor_power_kw}
                  onChange={(e) => setCfg({ ...cfg, motor_power_kw: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-eff" className="block text-slate-600 mb-1">Efficiency / Power Factor</label>
                <input
                  id="cfg-eff"
                  type="number"
                  min={0.4}
                  max={1}
                  step="0.01"
                  value={cfg.efficiency_factor}
                  onChange={(e) => setCfg({ ...cfg, efficiency_factor: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="cfg-maxh" className="block text-slate-600 mb-1">Max Pump Hours / Day</label>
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
                <label htmlFor="cfg-zones" className="block text-slate-600 mb-1">Distribution Zones</label>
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
                  className="px-3 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-4 py-2 bg-[#0F2A3D] text-white rounded-lg hover:bg-[#163B54] cursor-pointer disabled:opacity-60"
                >
                  {t.dashboard.saveConfig}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Flagged Exceptions & Recent Notices */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#0F2A3D]">{t.dashboard.recentExceptions}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs font-medium text-cyan-800 hover:underline cursor-pointer no-print"
            >
              Review Audit Ledger →
            </button>
          </div>

          {data.recent_exceptions.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No water or energy exceptions flagged in the current cycle.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {data.recent_exceptions.map((ex) => (
                <div key={ex.slot_id} className="py-3 first:pt-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      Slot #{ex.slot_id} · {ex.farmer_code} ({ex.farmer_name})
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-red-700">
                      {ex.variance_pct > 0 ? '+' : ''}{ex.variance_pct}% ({ex.actual_m3} / {ex.planned_m3} m³)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-red-800">{ex.exception_reason}</p>
                  {ex.operator_note && (
                    <p className="mt-1 text-xs text-slate-600">Operator note: {ex.operator_note}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-slate-200">
            <h3 className="text-xs font-semibold text-slate-600 mb-2.5">{t.dashboard.notices}</h3>
            <div className="space-y-2">
              {data.notices.slice(0, 3).map((n) => (
                <div key={n.id} className="text-xs text-slate-700">
                  <p className="font-medium text-slate-900">
                    {language === 'or' ? n.title_or : n.title_en}
                  </p>
                  <p className="text-slate-500 mt-0.5">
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
