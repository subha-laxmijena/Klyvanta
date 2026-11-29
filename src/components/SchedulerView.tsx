import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Gauge,
  Edit3,
  Download,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { downloadCsv } from '../utils/csv';
import type { AuthUser, Language, ScheduleRecord, ScheduleSlotRecord } from '../shared/types';

interface SchedulerViewProps {
  user: AuthUser;
  language: Language;
  onNavigate: (tab: string) => void;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function SchedulerView({ user, language, onNavigate }: SchedulerViewProps) {
  const t = TRANSLATIONS[language];
  const isOperator = user.role === 'operator';
  const [schedule, setSchedule] = useState<ScheduleRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Override modal state
  const [overrideTarget, setOverrideTarget] = useState<ScheduleSlotRecord | null>(null);
  const [overrideVol, setOverrideVol] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  // Reading / Simulation modal state
  const [readingTarget, setReadingTarget] = useState<ScheduleSlotRecord | null>(null);
  const [readingForm, setReadingForm] = useState({
    actual_runtime_min: '',
    actual_volume_m3: '',
    kwh: '',
    source: 'simulated' as 'simulated' | 'manual' | 'meter',
    operator_note: '',
  });

  const loadSchedule = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLatestSchedule(1);
      setSchedule(res.schedule);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pump schedule');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.generateSchedule(1);
      setSchedule(res.schedule);
      setSuccess(
        `Generated Schedule #${res.schedule.id} with ${res.schedule.slots.length} non-overlapping pump slots. Tie-break fairness rotation applied.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate schedule');
    } finally {
      setGenerating(false);
    }
  };

  const openOverride = (slot: ScheduleSlotRecord) => {
    setOverrideTarget(slot);
    setOverrideVol(String(slot.allocated_m3));
    setOverrideReason('');
    setError(null);
  };

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget) return;
    setError(null);
    setSuccess(null);
    try {
      const res = await api.overrideSlot(overrideTarget.id, Number(overrideVol), overrideReason);
      setSchedule(res.schedule);
      setSuccess(`Slot #${overrideTarget.id} (${overrideTarget.farmer_code}) overridden and recorded in immutable audit trail.`);
      setOverrideTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Override failed');
    }
  };

  const openReading = (slot: ScheduleSlotRecord, preset?: 'nominal' | 'low_flow') => {
    setReadingTarget(slot);
    const plannedMin = Math.round(slot.runtime_hours * 60);
    if (preset === 'low_flow') {
      const actualVol = Number((slot.allocated_m3 * 0.78).toFixed(1));
      const actualKwh = Number((slot.planned_kwh * 1.06).toFixed(2));
      setReadingForm({
        actual_runtime_min: String(plannedMin),
        actual_volume_m3: String(actualVol),
        kwh: String(actualKwh),
        source: 'simulated',
        operator_note: 'Simulated lateral pressure drop / partial silt blockage in distribution channel.',
      });
    } else {
      const actualVol = Number((slot.allocated_m3 * 0.97).toFixed(1));
      const actualKwh = Number((slot.planned_kwh * 0.99).toFixed(2));
      setReadingForm({
        actual_runtime_min: String(plannedMin),
        actual_volume_m3: String(actualVol),
        kwh: String(actualKwh),
        source: preset === 'nominal' ? 'simulated' : 'manual',
        operator_note:
          preset === 'nominal'
            ? 'Simulated nominal pump run — delivery within ±5% tolerance.'
            : '',
      });
    }
    setError(null);
  };

  const handleReadingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readingTarget) return;
    setError(null);
    setSuccess(null);
    try {
      const res = await api.recordReading(readingTarget.id, {
        actual_runtime_min: Number(readingForm.actual_runtime_min),
        actual_volume_m3: Number(readingForm.actual_volume_m3),
        kwh: Number(readingForm.kwh),
        source: readingForm.source,
        operator_note: readingForm.operator_note,
      });
      setSchedule(res.schedule);
      setSuccess(
        `Reading saved for Slot #${readingTarget.id} (${readingTarget.farmer_code}) — variance computed and appended to Water Audit.`,
      );
      setReadingTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record reading');
    }
  };

  const handleExportScheduleCsv = () => {
    if (!schedule) return;
    const headers = [
      'Rank',
      'Slot ID',
      'Farmer Code',
      'Farmer Name',
      'Zone',
      'Start',
      'End',
      'Runtime (h)',
      'Requested (m3)',
      'Allocated (m3)',
      'Planned kWh (Rough Est)',
      'Fairness Reason',
      'Override Reason',
    ];
    const rows = schedule.slots.map((s) => [
      s.priority_rank,
      s.id,
      s.farmer_code,
      s.farmer_name,
      s.zone,
      s.start_at,
      s.end_at,
      s.runtime_hours,
      s.requested_m3,
      s.allocated_m3,
      s.planned_kwh,
      s.fairness_reason_en,
      s.override_reason ?? '',
    ]);
    downloadCsv(`klyvanta-schedule-${schedule.date}.csv`, headers, rows);
  };

  const windowStartMin = 6 * 60;
  const windowEndMin = 18 * 60;
  const totalWindowMin = windowEndMin - windowStartMin;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Deterministic Heuristic · Non-Overlapping Pump Slots · Explainable Fairness
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-0.5">
            {t.scheduler.heading}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 no-print">
          {schedule && (
            <button
              type="button"
              onClick={handleExportScheduleCsv}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.common.exportCsv}</span>
            </button>
          )}
          {isOperator && (
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F2A3D] hover:bg-[#163B54] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{generating ? 'Generating...' : t.scheduler.generateBtn}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-3" role="status">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="font-semibold underline whitespace-nowrap cursor-pointer"
          >
            Inspect Water Audit →
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-10 bg-white border border-slate-200 rounded-xl text-center text-sm text-slate-500">
          {t.common.loading}
        </div>
      ) : !schedule ? (
        <div className="p-10 bg-white border border-slate-200 rounded-xl text-center space-y-3">
          <p className="text-sm text-slate-600">No schedule has been generated for this scheme yet.</p>
          {isOperator && (
            <button
              type="button"
              onClick={handleGenerate}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F2A3D] rounded-lg cursor-pointer"
            >
              {t.scheduler.generateBtn}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Schedule header summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-sm font-semibold text-[#0F2A3D]">
                  {t.scheduler.timelineTitle} — Schedule #{schedule.id} ({schedule.date})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Algorithm: <span className="font-mono">{schedule.algorithm_version}</span> · Created by {schedule.created_by}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums text-slate-700">
                <span>
                  Allocated: <strong className="text-[#0F2A3D]">{schedule.total_allocated_m3}</strong> / {schedule.available_volume_m3} m³
                </span>
                <span>
                  Runtime: <strong className="text-[#0F2A3D]">{schedule.total_runtime_hours} h</strong>
                </span>
                <span>
                  Est. Energy: <strong className="text-[#0F2A3D]">{schedule.estimated_kwh} kWh</strong> ({t.common.roughEstimate})
                </span>
              </div>
            </div>

            {/* Visual non-overlapping timeline (06:00 - 18:00) */}
            <div className="mt-5">
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1.5">
                {['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00'].map((hr) => (
                  <span key={hr}>{hr}</span>
                ))}
              </div>
              <div className="relative h-12 bg-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {schedule.slots.map((slot, i) => {
                  const startM = timeToMinutes(slot.start_at);
                  const endM = timeToMinutes(slot.end_at);
                  const leftPct = Math.max(0, ((startM - windowStartMin) / totalWindowMin) * 100);
                  const widthPct = Math.max(3, ((endM - startM) / totalWindowMin) * 100);
                  const bgClass = slot.reading?.exception_flag
                    ? 'bg-red-700'
                    : slot.reading
                    ? 'bg-emerald-700'
                    : i % 2 === 0
                    ? 'bg-[#0F2A3D]'
                    : 'bg-cyan-800';
                  return (
                    <div
                      key={slot.id}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`${slot.farmer_code} (${slot.farmer_name}): ${slot.start_at}–${slot.end_at} (${slot.allocated_m3} m³)`}
                      className={`absolute top-1.5 bottom-1.5 ${bgClass} text-white rounded px-2 flex flex-col justify-center overflow-hidden border border-white/25`}
                    >
                      <span className="text-[11px] font-mono font-semibold truncate">{slot.farmer_code}</span>
                      <span className="text-[10px] opacity-85 truncate font-mono">{slot.start_at}–{slot.end_at}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                <span>Scheduled (Navy/Teal)</span>
                <span>·</span>
                <span>Completed within tolerance (Green)</span>
                <span>·</span>
                <span>Discrepancy flagged (Red)</span>
                <span>·</span>
                <span>5-minute valve switching gap enforced between slots</span>
              </div>
            </div>
          </div>

          {/* Slot Allocation & Fairness Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="py-3 px-3 font-semibold">Rank</th>
                    <th className="py-3 px-3 font-semibold">Farmer &amp; Crop</th>
                    <th className="py-3 px-3 font-semibold">Pump Window</th>
                    <th className="py-3 px-3 font-semibold text-right">Allocation</th>
                    <th className="py-3 px-3 font-semibold text-right">Est. Energy</th>
                    <th className="py-3 px-3 font-semibold">{t.scheduler.fairnessColumn}</th>
                    <th className="py-3 px-3 font-semibold">Delivery Reading</th>
                    {isOperator && <th className="py-3 px-3 font-semibold text-right no-print">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {schedule.slots.map((slot) => (
                    <tr key={slot.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-3 font-mono font-bold text-[#0F2A3D]">
                        #{slot.priority_rank}
                        <div className="text-[11px] font-normal text-slate-500">Score {slot.priority_score}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-900">
                          <span className="font-mono">{slot.farmer_code}</span> · {slot.farmer_name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {slot.zone} · {t.crops[slot.crop]} ({t.stages[slot.crop_stage]})
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {slot.start_at} – {slot.end_at}
                        </div>
                        <div className="text-[11px] text-slate-500">{slot.runtime_hours} h runtime</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{slot.allocated_m3} m³</div>
                        <div className="text-[11px] text-slate-500">of {slot.requested_m3} m³</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-medium text-slate-900">{slot.planned_kwh} kWh</div>
                        <div className="text-[11px] text-slate-500">Rough est.</div>
                      </td>
                      <td className="py-3.5 px-3 max-w-xs leading-relaxed text-slate-700">
                        <p>{language === 'or' ? slot.fairness_reason_or : slot.fairness_reason_en}</p>
                        {slot.override_reason && (
                          <p className="mt-1 text-amber-800 font-medium">
                            Operator override: {slot.override_reason}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {slot.reading ? (
                          <div className="font-mono tabular-nums">
                            <div
                              className={`font-semibold inline-flex items-center gap-1 ${
                                slot.reading.exception_flag ? 'text-red-700' : 'text-emerald-700'
                              }`}
                            >
                              {slot.reading.exception_flag ? (
                                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {slot.reading.actual_volume_m3} m³ ({slot.reading.variance_pct > 0 ? '+' : ''}
                                {slot.reading.variance_pct}%)
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 font-sans capitalize">
                              Source: {slot.reading.source} · {slot.reading.kwh} kWh
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Pending pump run</span>
                        )}
                      </td>
                      {isOperator && (
                        <td className="py-3.5 px-3 text-right whitespace-nowrap no-print">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <button
                              type="button"
                              aria-label={`Record reading for ${slot.farmer_code}`}
                              onClick={() => openReading(slot, 'nominal')}
                              className="px-2.5 py-1.5 text-[11px] font-medium text-white bg-cyan-800 hover:bg-cyan-900 rounded inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Gauge className="w-3 h-3" aria-hidden="true" />
                              <span>{slot.reading ? 'Update Reading' : t.scheduler.recordReadingBtn}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Override slot for ${slot.farmer_code}`}
                              onClick={() => openOverride(slot)}
                              className="px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                              <span>{t.scheduler.overrideBtn}</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Operator Override Dialog */}
      {overrideTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-title"
        >
          <form onSubmit={handleOverrideSubmit} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 id="override-title" className="text-base font-semibold text-[#0F2A3D]">
              {t.scheduler.overrideModalTitle}
            </h3>
            <p className="text-xs text-slate-600">
              Slot #{overrideTarget.id} · {overrideTarget.farmer_code} ({overrideTarget.farmer_name}) · Current allocation: {overrideTarget.allocated_m3} m³
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="ovr-vol" className="block text-slate-700 font-medium mb-1">
                  New Allocated Volume (m³)
                </label>
                <input
                  id="ovr-vol"
                  type="number"
                  required
                  min={5}
                  max={1000}
                  step="0.5"
                  value={overrideVol}
                  onChange={(e) => setOverrideVol(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="ovr-reason" className="block text-slate-700 font-medium mb-1">
                  Mandatory Audit Reason
                </label>
                <textarea
                  id="ovr-reason"
                  required
                  minLength={5}
                  rows={3}
                  placeholder="Explain why the fair heuristic allocation is being overridden..."
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="px-3.5 py-2 text-xs border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F2A3D] rounded-lg cursor-pointer"
              >
                Log Override
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pump Simulation / Manual Reading Dialog */}
      {readingTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reading-title"
        >
          <form onSubmit={handleReadingSubmit} className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <h3 id="reading-title" className="text-base font-semibold text-[#0F2A3D]">
              {t.scheduler.readingModalTitle}
            </h3>
            <p className="text-xs text-slate-600">
              Slot #{readingTarget.id} · {readingTarget.farmer_code} ({readingTarget.farmer_name}) · Planned: {readingTarget.allocated_m3} m³ · {Math.round(readingTarget.runtime_hours * 60)} min · {readingTarget.planned_kwh} kWh
            </p>

            {/* Quick simulation presets */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-medium text-slate-500">Simulation presets:</span>
              <button
                type="button"
                onClick={() => openReading(readingTarget, 'nominal')}
                className="px-2.5 py-1 text-[11px] font-medium border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
              >
                Nominal Run (~97%)
              </button>
              <button
                type="button"
                onClick={() => openReading(readingTarget, 'low_flow')}
                className="px-2.5 py-1 text-[11px] font-medium border border-amber-300 bg-amber-50 text-amber-900 rounded hover:bg-amber-100 cursor-pointer"
              >
                Simulate Pressure Drop (-22% Discrepancy)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="rd-source" className="block text-slate-700 font-medium mb-1">Reading Source</label>
                <select
                  id="rd-source"
                  value={readingForm.source}
                  onChange={(e) =>
                    setReadingForm({ ...readingForm, source: e.target.value as 'simulated' | 'manual' | 'meter' })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="simulated">Simulated (Demo Pump Run)</option>
                  <option value="manual">Manual Operator Entry</option>
                  <option value="meter">Flow / Energy Meter</option>
                </select>
              </div>
              <div>
                <label htmlFor="rd-min" className="block text-slate-700 font-medium mb-1">Actual Runtime (minutes)</label>
                <input
                  id="rd-min"
                  type="number"
                  required
                  min={1}
                  max={1440}
                  value={readingForm.actual_runtime_min}
                  onChange={(e) => setReadingForm({ ...readingForm, actual_runtime_min: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="rd-vol" className="block text-slate-700 font-medium mb-1">Actual Delivered Volume (m³)</label>
                <input
                  id="rd-vol"
                  type="number"
                  required
                  min={0}
                  max={5000}
                  step="any"
                  value={readingForm.actual_volume_m3}
                  onChange={(e) => setReadingForm({ ...readingForm, actual_volume_m3: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="rd-kwh" className="block text-slate-700 font-medium mb-1">Estimated / Metered Energy (kWh)</label>
                <input
                  id="rd-kwh"
                  type="number"
                  required
                  min={0}
                  max={5000}
                  step="any"
                  value={readingForm.kwh}
                  onChange={(e) => setReadingForm({ ...readingForm, kwh: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="rd-note" className="block text-slate-700 font-medium mb-1">Operator Note</label>
                <textarea
                  id="rd-note"
                  rows={2}
                  placeholder="Record canal head condition, valve issue, or voltage observation..."
                  value={readingForm.operator_note}
                  onChange={(e) => setReadingForm({ ...readingForm, operator_note: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReadingTarget(null)}
                className="px-3.5 py-2 text-xs border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-cyan-800 hover:bg-cyan-900 rounded-lg cursor-pointer"
              >
                Save Reading &amp; Run Water Audit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
