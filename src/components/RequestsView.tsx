import React, { useEffect, useState } from 'react';
import { Calculator, CalendarClock, Check, X, Plus, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { estimateCropWaterDemand } from '../shared/irrigationEngine';
import type {
  AuthUser,
  CropStage,
  CropType,
  FarmerRecord,
  IrrigationRequestRecord,
  Language,
  SoilType,
} from '../shared/types';

interface RequestsViewProps {
  user: AuthUser;
  language: Language;
  onNavigate: (tab: string) => void;
}

export function RequestsView({ user, language, onNavigate }: RequestsViewProps) {
  const t = TRANSLATIONS[language];
  const isOperator = user.role === 'operator';
  const [requests, setRequests] = useState<IrrigationRequestRecord[]>([]);
  const [farmers, setFarmers] = useState<FarmerRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  // Interactive FAO-56 Estimator state
  const [estInput, setEstInput] = useState({
    crop: 'paddy' as CropType,
    crop_stage: 'flowering' as CropStage,
    area_ha: 1.2,
    eto_mm_day: 4.8,
    effective_rainfall_mm: 2.0,
    soil_type: 'clay_loam' as SoilType,
    soil_moisture_pct: 34 as number | null,
    irrigation_interval_days: 3,
  });

  // New request modal/inline state for Operator
  const [showNewForm, setShowNewForm] = useState(false);
  const [newReq, setNewReq] = useState({
    field_id: '',
    requested_date: new Date().toISOString().slice(0, 10),
    preferred_window: 'Morning (06:00–12:00)',
    urgency_reason: '',
    requested_volume_m3: '',
    days_since_irrigation: '5',
  });

  const liveEstimate = (() => {
    try {
      return estimateCropWaterDemand(estInput);
    } catch {
      return null;
    }
  })();

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqRes, farmRes] = await Promise.all([
        api.getRequests(statusFilter),
        api.getFarmers(),
      ]);
      setRequests(reqRes.requests);
      setFarmers(farmRes.farmers);
      if (farmRes.farmers.length > 0 && !newReq.field_id && farmRes.farmers[0].fields[0]) {
        setNewReq((prev) => ({ ...prev, field_id: String(farmRes.farmers[0].fields[0].id) }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleStatusUpdate = async (id: number, status: 'approved' | 'rejected') => {
    setError(null);
    setSuccess(null);
    try {
      await api.updateRequestStatus(
        id,
        status,
        status === 'approved' ? 'Approved by operator for upcoming pump cycle' : 'Deferred by operator',
      );
      setSuccess(`Request #${id} marked as ${status} and recorded in audit trail.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const res = await api.createRequest({
        field_id: Number(newReq.field_id),
        requested_date: newReq.requested_date,
        preferred_window: newReq.preferred_window,
        urgency_reason: newReq.urgency_reason,
        requested_volume_m3: newReq.requested_volume_m3 ? Number(newReq.requested_volume_m3) : undefined,
        days_since_irrigation: Number(newReq.days_since_irrigation || 4),
      });
      setSuccess(`Request #${res.id} submitted (FAO-56 estimate: ${res.estimated_demand.volume_m3} m³).`);
      setShowNewForm(false);
      setNewReq((prev) => ({ ...prev, urgency_reason: '', requested_volume_m3: '' }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create request');
    }
  };

  const handleGenerateSchedule = async () => {
    setGenerating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.generateSchedule(1);
      setSuccess(
        `Fair pump schedule #${res.schedule.id} generated with ${res.schedule.slots.length} non-overlapping slots (${res.schedule.total_allocated_m3} m³).`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Schedule generation failed');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            FAO-56 Rule-Based Crop Demand &amp; Priority Queue
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-0.5">
            {t.requests.heading}
          </h1>
        </div>
        {isOperator && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowNewForm(!showNewForm)}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showNewForm ? t.common.cancel : 'Log Farmer Request'}</span>
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateSchedule}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F2A3D] hover:bg-[#163B54] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{generating ? 'Scheduling...' : t.requests.generateSchedule}</span>
            </button>
          </div>
        )}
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
            onClick={() => onNavigate('scheduler')}
            className="font-semibold underline whitespace-nowrap cursor-pointer"
          >
            View Schedule →
          </button>
        </div>
      )}

      {/* Optional Operator Log Request form */}
      {showNewForm && isOperator && (
        <form onSubmit={handleCreateRequest} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F2A3D]">{t.requests.submitHeading}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="req-field" className="block text-slate-600 mb-1">Farmer &amp; Field Plot</label>
              <select
                id="req-field"
                required
                value={newReq.field_id}
                onChange={(e) => setNewReq({ ...newReq, field_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {farmers.flatMap((f) =>
                  f.fields.map((fld) => (
                    <option key={fld.id} value={fld.id}>
                      {f.farmer_code} · {f.name} — {fld.field_name} ({t.crops[fld.crop]}, {fld.area_ha} ha)
                    </option>
                  )),
                )}
              </select>
            </div>
            <div>
              <label htmlFor="req-date" className="block text-slate-600 mb-1">Requested Date</label>
              <input
                id="req-date"
                type="date"
                required
                value={newReq.requested_date}
                onChange={(e) => setNewReq({ ...newReq, requested_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="req-window" className="block text-slate-600 mb-1">Preferred Window</label>
              <select
                id="req-window"
                value={newReq.preferred_window}
                onChange={(e) => setNewReq({ ...newReq, preferred_window: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Morning (06:00–10:00)">Morning (06:00–10:00)</option>
                <option value="Midday (10:00–14:00)">Midday (10:00–14:00)</option>
                <option value="Afternoon (14:00–18:00)">Afternoon (14:00–18:00)</option>
              </select>
            </div>
            <div>
              <label htmlFor="req-days" className="block text-slate-600 mb-1">Days Since Last Irrigation</label>
              <input
                id="req-days"
                type="number"
                min={0}
                max={30}
                value={newReq.days_since_irrigation}
                onChange={(e) => setNewReq({ ...newReq, days_since_irrigation: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="req-vol" className="block text-slate-600 mb-1">Requested Volume m³ (leave blank for FAO-56 auto)</label>
              <input
                id="req-vol"
                type="number"
                min={1}
                max={2000}
                placeholder="Auto-computed via FAO-56"
                value={newReq.requested_volume_m3}
                onChange={(e) => setNewReq({ ...newReq, requested_volume_m3: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="req-urgency" className="block text-slate-600 mb-1">Urgency / Field Observation</label>
              <input
                id="req-urgency"
                type="text"
                placeholder="e.g. Flowering stage dry cracks"
                value={newReq.urgency_reason}
                onChange={(e) => setNewReq({ ...newReq, urgency_reason: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-cyan-800 hover:bg-cyan-900 rounded-lg cursor-pointer"
            >
              {t.requests.submitRequest}
            </button>
          </div>
        </form>
      )}

      {/* Interactive FAO-56 Demand Estimator showing transparent formula & assumptions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Calculator className="w-4 h-4 text-cyan-800" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F2A3D]">{t.requests.estimatorHeading}</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label htmlFor="est-crop" className="block text-slate-600 mb-1">Crop</label>
              <select
                id="est-crop"
                value={estInput.crop}
                onChange={(e) => setEstInput({ ...estInput, crop: e.target.value as CropType })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(t.crops).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="est-stage" className="block text-slate-600 mb-1">Crop Stage</label>
              <select
                id="est-stage"
                value={estInput.crop_stage}
                onChange={(e) => setEstInput({ ...estInput, crop_stage: e.target.value as CropStage })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(t.stages).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="est-soil" className="block text-slate-600 mb-1">Soil Type</label>
              <select
                id="est-soil"
                value={estInput.soil_type}
                onChange={(e) => setEstInput({ ...estInput, soil_type: e.target.value as SoilType })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(t.soils).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="est-area" className="block text-slate-600 mb-1">Field Area (ha)</label>
              <input
                id="est-area"
                type="number"
                step="0.1"
                min={0.1}
                max={20}
                value={estInput.area_ha}
                onChange={(e) => setEstInput({ ...estInput, area_ha: Number(e.target.value) })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="est-eto" className="block text-slate-600 mb-1">Ref. ETo (mm/day)</label>
              <input
                id="est-eto"
                type="number"
                step="0.1"
                min={0.5}
                max={12}
                value={estInput.eto_mm_day}
                onChange={(e) => setEstInput({ ...estInput, eto_mm_day: Number(e.target.value) })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="est-rain" className="block text-slate-600 mb-1">Eff. Rainfall (mm)</label>
              <input
                id="est-rain"
                type="number"
                step="0.5"
                min={0}
                max={100}
                value={estInput.effective_rainfall_mm}
                onChange={(e) => setEstInput({ ...estInput, effective_rainfall_mm: Number(e.target.value) })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#F8FAFB] border border-slate-200 rounded-lg p-4 text-xs space-y-2.5">
            {liveEstimate ? (
              <>
                <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-slate-200">
                  <span className="font-semibold text-[#0F2A3D]">Estimated Net Irrigation Need</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-cyan-900">
                    {liveEstimate.volume_m3} m³
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-700 leading-relaxed">
                  {liveEstimate.formula_summary}
                </p>
                <div className="pt-1">
                  <p className="font-semibold text-slate-700 mb-1">{t.requests.assumptionsTitle}</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {liveEstimate.assumptions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
                {liveEstimate.paddy_note && (
                  <p className="pt-1 text-amber-800 font-medium">{liveEstimate.paddy_note}</p>
                )}
              </>
            ) : (
              <p className="text-red-700">Enter valid positive numbers for area, ETo, and rainfall.</p>
            )}
          </div>
        </div>
      </section>

      {/* Request Queue Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#0F2A3D]">Irrigation Request Queue</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start" role="group" aria-label="Filter requests by status">
            {['all', 'pending', 'approved', 'scheduled', 'completed', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? t.common.all : st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Req #</th>
                <th className="py-2.5 px-3 font-semibold">Farmer &amp; Zone</th>
                <th className="py-2.5 px-3 font-semibold">Crop &amp; Stage</th>
                <th className="py-2.5 px-3 font-semibold">Urgency &amp; Gap</th>
                <th className="py-2.5 px-3 font-semibold text-right">FAO-56 Est.</th>
                <th className="py-2.5 px-3 font-semibold text-right">Requested</th>
                <th className="py-2.5 px-3 font-semibold text-right">Priority</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                {isOperator && <th className="py-2.5 px-3 font-semibold text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={isOperator ? 9 : 8} className="py-8 text-center text-slate-500">
                    {t.common.loading}
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={isOperator ? 9 : 8} className="py-8 text-center text-slate-500">
                    {t.common.noRecords}
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-mono text-slate-500">#{r.id}</td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-semibold text-[#0F2A3D]">{r.farmer_code}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="font-medium">{r.farmer_name}</span>
                      <div className="text-[11px] text-slate-500">{r.zone} · {r.field_name} ({r.area_ha} ha)</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium">{t.crops[r.crop]}</div>
                      <div className="text-[11px] text-slate-500">{t.stages[r.crop_stage]}</div>
                    </td>
                    <td className="py-3 px-3 max-w-[220px]">
                      <div className="truncate text-slate-700" title={r.urgency_reason}>
                        {r.urgency_reason || 'Standard cycle request'}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {r.days_since_irrigation} days since irrigation · {r.requested_date}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.estimated_demand_m3} m³
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {r.requested_volume_m3} m³
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          r.priority_tier === 'Critical'
                            ? 'text-red-700 font-semibold'
                            : r.priority_tier === 'High'
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-700'
                        }
                      >
                        {r.priority_score} · {r.priority_tier}
                      </span>
                    </td>
                    <td className="py-3 px-3 capitalize font-medium text-slate-700">{r.status}</td>
                    {isOperator && (
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {r.status !== 'completed' ? (
                          <div className="inline-flex items-center gap-1.5">
                            {r.status !== 'approved' && r.status !== 'scheduled' && (
                              <button
                                type="button"
                                aria-label={`Approve request ${r.id}`}
                                onClick={() => handleStatusUpdate(r.id, 'approved')}
                                className="px-2 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 rounded inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>{t.requests.approve}</span>
                              </button>
                            )}
                            {r.status !== 'rejected' && (
                              <button
                                type="button"
                                aria-label={`Reject request ${r.id}`}
                                onClick={() => handleStatusUpdate(r.id, 'rejected')}
                                className="px-2 py-1 text-[11px] font-medium text-red-800 border border-red-300 bg-red-50 hover:bg-red-100 rounded inline-flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                                <span>{t.requests.reject}</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Logged</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
