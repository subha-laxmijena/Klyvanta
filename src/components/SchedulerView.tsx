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

  const [overrideTarget, setOverrideTarget] = useState<ScheduleSlotRecord | null>(null);
  const [overrideVol, setOverrideVol] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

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
        `Fresh fair schedule #${res.schedule.id} created with ${res.schedule.slots.length} non-overlapping farm turns. Tie-break fairness rotation applied.`,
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
      setSuccess(`Turn #${overrideTarget.id} (${overrideTarget.farmer_code}) adjusted and saved in permanent audit history.`);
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
        operator_note: 'Simulated drop in water pressure — possible silt or partial valve blockage.',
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
            ? 'Simulated smooth pump run — water reached field as planned.'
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
        `Reading saved for Slot #${readingTarget.id} (${readingTarget.farmer_code}) — water check updated automatically.`,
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
      'Asked (m3)',
      'Promised (m3)',
      'Est. kWh (Rough)',
      'Why Chosen',
      'Adjustment Note',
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
    downloadCsv(`krushjal-pump-turns-${schedule.date}.csv`, headers, rows);
  };

  const windowStartMin = 6 * 60;
  const windowEndMin = 18 * 60;
  const totalWindowMin = windowEndMin - windowStartMin;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-800">
            Clear One-by-One Pump Turns · Every Priority Explained Openly
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B3B36] mt-0.5">
            {t.scheduler.heading}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 no-print">
          {schedule && (
            <button
              type="button"
              onClick={handleExportScheduleCsv}
              className="px-3.5 py-2 text-xs font-semibold text-emerald-950 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B3B36] hover:bg-[#115049] rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span>{generating ? 'Making Schedule...' : t.scheduler.generateBtn}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-3" role="status">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="font-bold text-teal-900 underline whitespace-nowrap cursor-pointer"
          >
            Open Water Check →
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-10 bg-white border border-emerald-950/10 rounded-2xl text-center text-sm text-slate-500">
          {t.common.loading}
        </div>
      ) : !schedule ? (
        <div className="p-10 bg-white border border-emerald-950/10 rounded-2xl text-center space-y-3">
          <p className="text-sm text-slate-600">No pump schedule created yet.</p>
          {isOperator && (
            <button
              type="button"
              onClick={handleGenerate}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B3B36] rounded-xl cursor-pointer"
            >
              {t.scheduler.generateBtn}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Colorful Non-Overlapping Daily Pump Bar */}
          <div className="bg-white border border-emerald-950/10 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-sm font-bold text-[#0B3B36]">
                  {t.scheduler.timelineTitle} — Schedule #{schedule.id} ({schedule.date})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Prepared by {schedule.created_by} · 5-minute safe gap between every farm turn
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums text-slate-700">
                <span>
                  Water: <strong className="text-sky-900">{schedule.total_allocated_m3}</strong> / {schedule.available_volume_m3} m³
                </span>
                <span>
                  Pump Time: <strong className="text-emerald-900">{schedule.total_runtime_hours} h</strong>
                </span>
                <span>
                  Power: <strong className="text-amber-900">{schedule.estimated_kwh} kWh</strong> ({t.common.roughEstimate})
                </span>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mb-2">
                {['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00'].map((hr) => (
                  <span key={hr}>{hr}</span>
                ))}
              </div>
              <div className="relative h-14 bg-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {schedule.slots.map((slot, i) => {
                  const startM = timeToMinutes(slot.start_at);
                  const endM = timeToMinutes(slot.end_at);
                  const leftPct = Math.max(0, ((startM - windowStartMin) / totalWindowMin) * 100);
                  const widthPct = Math.max(3, ((endM - startM) / totalWindowMin) * 100);
                  const bgClass = slot.reading?.exception_flag
                    ? 'bg-red-600'
                    : slot.reading
                    ? 'bg-emerald-600'
                    : i % 2 === 0
                    ? 'bg-sky-700'
                    : 'bg-teal-700';
                  return (
                    <div
                      key={slot.id}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`${slot.farmer_code} (${slot.farmer_name}): ${slot.start_at}–${slot.end_at} (${slot.allocated_m3} m³)`}
                      className={`absolute top-1.5 bottom-1.5 ${bgClass} text-white rounded-lg px-2.5 flex flex-col justify-center overflow-hidden border border-white/30`}
                    >
                      <span className="text-[11px] font-mono font-bold truncate">{slot.farmer_code}</span>
                      <span className="text-[10px] opacity-90 truncate font-mono">{slot.start_at}–{slot.end_at}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="font-medium text-sky-800">Blue/Teal = Upcoming turn</span>
                <span>·</span>
                <span className="font-medium text-emerald-800">Green = Water delivered well</span>
                <span>·</span>
                <span className="font-medium text-red-700">Red = Water shortage / needs check</span>
              </div>
            </div>
          </div>

          {/* Slot Table */}
          <div className="bg-white border border-emerald-950/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-emerald-50/60 text-slate-700">
                  <tr>
                    <th className="py-3 px-3 font-semibold">Turn</th>
                    <th className="py-3 px-3 font-semibold">Farmer &amp; Crop</th>
                    <th className="py-3 px-3 font-semibold">Pump Time</th>
                    <th className="py-3 px-3 font-semibold text-right">Water Share</th>
                    <th className="py-3 px-3 font-semibold text-right">Est. Power</th>
                    <th className="py-3 px-3 font-semibold">{t.scheduler.fairnessColumn}</th>
                    <th className="py-3 px-3 font-semibold">Actual Delivery</th>
                    {isOperator && <th className="py-3 px-3 font-semibold text-right no-print">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {schedule.slots.map((slot) => (
                    <tr key={slot.id} className="hover:bg-emerald-50/30 align-top">
                      <td className="py-3.5 px-3 font-mono font-bold text-[#0B3B36]">
                        #{slot.priority_rank}
                        <div className="text-[11px] font-normal text-slate-500">Score {slot.priority_score}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900">
                          <span className="font-mono text-teal-900">{slot.farmer_code}</span> · {slot.farmer_name}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {slot.zone} · {t.crops[slot.crop]} ({t.stages[slot.crop_stage]})
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-900">
                          {slot.start_at} – {slot.end_at}
                        </div>
                        <div className="text-[11px] text-slate-500">{slot.runtime_hours} h pump run</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-sky-900">{slot.allocated_m3} m³</div>
                        <div className="text-[11px] text-slate-500">asked {slot.requested_m3} m³</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-amber-900">{slot.planned_kwh} kWh</div>
                        <div className="text-[11px] text-slate-500">Rough est.</div>
                      </td>
                      <td className="py-3.5 px-3 max-w-xs leading-relaxed text-slate-700">
                        <p>{language === 'or' ? slot.fairness_reason_or : slot.fairness_reason_en}</p>
                        {slot.override_reason && (
                          <p className="mt-1 text-amber-900 font-semibold">
                            Adjusted by operator: {slot.override_reason}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {slot.reading ? (
                          <div className="font-mono tabular-nums">
                            <div
                              className={`font-bold inline-flex items-center gap-1 ${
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
                              {slot.reading.source} · {slot.reading.kwh} kWh
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Waiting for pump run</span>
                        )}
                      </td>
                      {isOperator && (
                        <td className="py-3.5 px-3 text-right whitespace-nowrap no-print">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <button
                              type="button"
                              aria-label={`Record reading for ${slot.farmer_code}`}
                              onClick={() => openReading(slot, 'nominal')}
                              className="px-3 py-1.5 text-[11px] font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Gauge className="w-3 h-3" aria-hidden="true" />
                              <span>{slot.reading ? 'Update Water' : t.scheduler.recordReadingBtn}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Override slot for ${slot.farmer_code}`}
                              onClick={() => openOverride(slot)}
                              className="px-3 py-1 text-[11px] font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1 cursor-pointer"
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
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-title"
        >
          <form onSubmit={handleOverrideSubmit} className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 id="override-title" className="text-base font-bold text-[#0B3B36]">
              {t.scheduler.overrideModalTitle}
            </h3>
            <p className="text-xs text-slate-600">
              Turn #{overrideTarget.id} · {overrideTarget.farmer_code} ({overrideTarget.farmer_name}) · Current water share: {overrideTarget.allocated_m3} m³
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="ovr-vol" className="block text-slate-700 font-semibold mb-1">
                  New Water Amount (m³)
                </label>
                <input
                  id="ovr-vol"
                  type="number"
                  required
                  min={5}
                  max={1000}
                  step="any"
                  value={overrideVol}
                  onChange={(e) => setOverrideVol(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label htmlFor="ovr-reason" className="block text-slate-700 font-semibold mb-1">
                  Reason for Change (Saved Permanently)
                </label>
                <textarea
                  id="ovr-reason"
                  required
                  minLength={5}
                  rows={3}
                  placeholder="Write clearly why this farmer's water amount is being changed..."
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="px-3.5 py-2 text-xs border border-slate-300 rounded-xl text-slate-700 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B3B36] rounded-xl cursor-pointer"
              >
                Save Adjustment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pump Reading Dialog */}
      {readingTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reading-title"
        >
          <form onSubmit={handleReadingSubmit} className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <h3 id="reading-title" className="text-base font-bold text-[#0B3B36]">
              {t.scheduler.readingModalTitle}
            </h3>
            <p className="text-xs text-slate-600">
              Turn #{readingTarget.id} · {readingTarget.farmer_code} ({readingTarget.farmer_name}) · Promised: {readingTarget.allocated_m3} m³ · {Math.round(readingTarget.runtime_hours * 60)} min · {readingTarget.planned_kwh} kWh
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold text-slate-500">Quick demo tests:</span>
              <button
                type="button"
                onClick={() => openReading(readingTarget, 'nominal')}
                className="px-3 py-1.5 text-[11px] font-semibold border border-emerald-300 bg-emerald-50 text-emerald-900 rounded-lg hover:bg-emerald-100 cursor-pointer"
              >
                Good Pump Run (~97%)
              </button>
              <button
                type="button"
                onClick={() => openReading(readingTarget, 'low_flow')}
                className="px-3 py-1.5 text-[11px] font-semibold border border-amber-300 bg-amber-50 text-amber-950 rounded-lg hover:bg-amber-100 cursor-pointer"
              >
                Test Low Pressure (-22% Short)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="rd-source" className="block text-slate-700 font-semibold mb-1">How Measured</label>
                <select
                  id="rd-source"
                  value={readingForm.source}
                  onChange={(e) =>
                    setReadingForm({ ...readingForm, source: e.target.value as 'simulated' | 'manual' | 'meter' })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="simulated">Simulated (Demo Test)</option>
                  <option value="manual">Operator Manual Entry</option>
                  <option value="meter">Flow / Electric Meter</option>
                </select>
              </div>
              <div>
                <label htmlFor="rd-min" className="block text-slate-700 font-semibold mb-1">Actual Pump Minutes</label>
                <input
                  id="rd-min"
                  type="number"
                  required
                  min={1}
                  max={1440}
                  value={readingForm.actual_runtime_min}
                  onChange={(e) => setReadingForm({ ...readingForm, actual_runtime_min: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label htmlFor="rd-vol" className="block text-slate-700 font-semibold mb-1">Actual Water Delivered (m³)</label>
                <input
                  id="rd-vol"
                  type="number"
                  required
                  min={0}
                  max={5000}
                  step="any"
                  value={readingForm.actual_volume_m3}
                  onChange={(e) => setReadingForm({ ...readingForm, actual_volume_m3: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label htmlFor="rd-kwh" className="block text-slate-700 font-semibold mb-1">Electricity Used (kWh)</label>
                <input
                  id="rd-kwh"
                  type="number"
                  required
                  min={0}
                  max={5000}
                  step="any"
                  value={readingForm.kwh}
                  onChange={(e) => setReadingForm({ ...readingForm, kwh: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="rd-note" className="block text-slate-700 font-semibold mb-1">Operator Note</label>
                <textarea
                  id="rd-note"
                  rows={2}
                  placeholder="Write what happened at the pump or field valve..."
                  value={readingForm.operator_note}
                  onChange={(e) => setReadingForm({ ...readingForm, operator_note: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReadingTarget(null)}
                className="px-3.5 py-2 text-xs border border-slate-300 rounded-xl text-slate-700 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl cursor-pointer"
              >
                Save Water &amp; Power Reading
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
