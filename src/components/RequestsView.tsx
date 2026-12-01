import React, { useEffect, useState } from 'react';
import { Calculator, CalendarClock, Check, X, Plus, CheckCircle2, AlertCircle, Droplets } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { estimateCropWaterDemand } from '../shared/irrigationEngine';
import { buildFriendlyWaterSummary } from '../shared/plainLanguage';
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

  const estPumpHours = liveEstimate ? (liveEstimate.volume_m3 / 45).toFixed(1) : '0';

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
        status === 'approved' ? 'Approved for upcoming pump cycle' : 'Declined for this turn',
      );
      setSuccess(`Water request #${id} marked as ${status} and saved in permanent history.`);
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
      setSuccess(`Water request #${res.id} added (Crop water estimate: ${res.estimated_demand.volume_m3} m³).`);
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
        `New fair pump schedule #${res.schedule.id} created with ${res.schedule.slots.length} farm turns (${res.schedule.total_allocated_m3} m³ total).`,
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
          <p className="text-xs font-medium text-teal-800">
            Simple Crop Water Calculator &amp; Village Request Queue
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B3B36] mt-0.5">
            {t.requests.heading}
          </h1>
        </div>
        {isOperator && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowNewForm(!showNewForm)}
              className="px-3.5 py-2 text-xs font-semibold text-emerald-950 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showNewForm ? t.common.cancel : 'Add Farmer Request'}</span>
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateSchedule}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B3B36] hover:bg-[#115049] rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span>{generating ? 'Making Schedule...' : t.requests.generateSchedule}</span>
            </button>
          </div>
        )}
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
            onClick={() => onNavigate('scheduler')}
            className="font-bold text-teal-900 underline whitespace-nowrap cursor-pointer"
          >
            View Pump Turns →
          </button>
        </div>
      )}

      {showNewForm && isOperator && (
        <form onSubmit={handleCreateRequest} className="bg-white border border-emerald-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#0B3B36]">{t.requests.submitHeading}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="req-field" className="block text-slate-700 font-semibold mb-1">Farmer &amp; Farm Plot</label>
              <select
                id="req-field"
                required
                value={newReq.field_id}
                onChange={(e) => setNewReq({ ...newReq, field_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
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
              <label htmlFor="req-date" className="block text-slate-700 font-semibold mb-1">Date Needed</label>
              <input
                id="req-date"
                type="date"
                required
                value={newReq.requested_date}
                onChange={(e) => setNewReq({ ...newReq, requested_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label htmlFor="req-window" className="block text-slate-700 font-semibold mb-1">Preferred Time</label>
              <select
                id="req-window"
                value={newReq.preferred_window}
                onChange={(e) => setNewReq({ ...newReq, preferred_window: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              >
                <option value="Morning (06:00–10:00)">Morning (06:00–10:00)</option>
                <option value="Midday (10:00–14:00)">Midday (10:00–14:00)</option>
                <option value="Afternoon (14:00–18:00)">Afternoon (14:00–18:00)</option>
              </select>
            </div>
            <div>
              <label htmlFor="req-days" className="block text-slate-700 font-semibold mb-1">Days Since Last Watering</label>
              <input
                id="req-days"
                type="number"
                min={0}
                max={30}
                value={newReq.days_since_irrigation}
                onChange={(e) => setNewReq({ ...newReq, days_since_irrigation: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label htmlFor="req-vol" className="block text-slate-700 font-semibold mb-1">Water Asked (m³ · blank = auto calculate)</label>
              <input
                id="req-vol"
                type="number"
                min={1}
                max={2000}
                step="any"
                placeholder="Auto-calculated from crop"
                value={newReq.requested_volume_m3}
                onChange={(e) => setNewReq({ ...newReq, requested_volume_m3: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label htmlFor="req-urgency" className="block text-slate-700 font-semibold mb-1">Crop Condition / Urgency</label>
              <input
                id="req-urgency"
                type="text"
                placeholder="e.g. Flowering stage dry cracks"
                value={newReq.urgency_reason}
                onChange={(e) => setNewReq({ ...newReq, urgency_reason: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3.5 py-2 text-xs border border-slate-300 rounded-xl text-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
            >
              {t.requests.submitRequest}
            </button>
          </div>
        </form>
      )}

      {/* Interactive Crop Water Calculator with friendly sliders */}
      <section className="bg-white border border-sky-200/80 rounded-2xl p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#0B3B36]">{t.requests.estimatorHeading}</h2>
            <p className="text-xs text-slate-500">
              Change crop, farm size, or rain below to instantly see how much water and pump time is needed.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="est-crop" className="block text-slate-700 font-semibold mb-1">Crop</label>
                <select
                  id="est-crop"
                  value={estInput.crop}
                  onChange={(e) => setEstInput({ ...estInput, crop: e.target.value as CropType })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {Object.entries(t.crops).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="est-stage" className="block text-slate-700 font-semibold mb-1">Growth Stage</label>
                <select
                  id="est-stage"
                  value={estInput.crop_stage}
                  onChange={(e) => setEstInput({ ...estInput, crop_stage: e.target.value as CropStage })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {Object.entries(t.stages).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="est-soil" className="block text-slate-700 font-semibold mb-1">Soil Type</label>
                <select
                  id="est-soil"
                  value={estInput.soil_type}
                  onChange={(e) => setEstInput({ ...estInput, soil_type: e.target.value as SoilType })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {Object.entries(t.soils).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Interactive visual range sliders for easy tactile exploration */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
                <div className="flex justify-between mb-1.5">
                  <label htmlFor="est-area" className="font-semibold text-emerald-950">Farm Size</label>
                  <span className="font-mono font-bold text-emerald-900">{estInput.area_ha} ha</span>
                </div>
                <input
                  id="est-area"
                  type="range"
                  min={0.2}
                  max={4.0}
                  step={0.1}
                  value={estInput.area_ha}
                  onChange={(e) => setEstInput({ ...estInput, area_ha: Number(e.target.value) })}
                  className="w-full accent-emerald-700 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
                <div className="flex justify-between mb-1.5">
                  <label htmlFor="est-eto" className="font-semibold text-amber-950">Sun Dryness</label>
                  <span className="font-mono font-bold text-amber-900">{estInput.eto_mm_day} mm</span>
                </div>
                <input
                  id="est-eto"
                  type="range"
                  min={1.5}
                  max={8.0}
                  step={0.1}
                  value={estInput.eto_mm_day}
                  onChange={(e) => setEstInput({ ...estInput, eto_mm_day: Number(e.target.value) })}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/70">
                <div className="flex justify-between mb-1.5">
                  <label htmlFor="est-rain" className="font-semibold text-sky-950">Recent Rain</label>
                  <span className="font-mono font-bold text-sky-900">{estInput.effective_rainfall_mm} mm</span>
                </div>
                <input
                  id="est-rain"
                  type="range"
                  min={0}
                  max={35}
                  step={0.5}
                  value={estInput.effective_rainfall_mm}
                  onChange={(e) => setEstInput({ ...estInput, effective_rainfall_mm: Number(e.target.value) })}
                  className="w-full accent-sky-700 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-gradient-to-br from-sky-50 via-white to-emerald-50/60 border border-sky-200/80 rounded-xl p-5 text-xs space-y-3 flex flex-col justify-between">
            {liveEstimate ? (
              <>
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-sky-200/70">
                  <div>
                    <p className="text-xs font-semibold text-sky-900 flex items-center gap-1.5">
                      <Droplets className="w-4 h-4 text-sky-700" aria-hidden="true" />
                      <span>Water Needed for This Field</span>
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      About <strong className="text-[#0B3B36] font-mono">{estPumpHours} hours</strong> on Pump P-01 (45 m³/h)
                    </p>
                  </div>
                  <span className="text-2xl font-bold font-mono tabular-nums text-sky-900">
                    {liveEstimate.volume_m3} m³
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="font-bold text-[#0B3B36]">
                    {language === 'or' ? 'ସରଳ ପାଣି ସୂଚନା' : 'Simple Water Summary'}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed bg-white/90 p-3.5 rounded-xl border border-sky-100">
                    {buildFriendlyWaterSummary({
                      language,
                      crop: estInput.crop,
                      cropStage: estInput.crop_stage,
                      areaHa: estInput.area_ha,
                      rainMm: estInput.effective_rainfall_mm,
                      volumeM3: liveEstimate.volume_m3,
                      pumpHours: estPumpHours,
                    })}
                  </p>
                </div>
              </>
            ) : (
              <p className="text-red-700">Adjust sliders to valid numbers to see water estimate.</p>
            )}
          </div>
        </div>
      </section>

      {/* Request Queue Table */}
      <section className="bg-white border border-emerald-950/10 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0B3B36]">Farmer Water Requests</h2>
          <div className="flex items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/70 rounded-xl self-start" role="group" aria-label="Filter requests by status">
            {['all', 'pending', 'approved', 'scheduled', 'completed', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st ? 'bg-[#0B3B36] text-white' : 'text-emerald-950 hover:bg-emerald-100'
                }`}
              >
                {st === 'all' ? t.common.all : st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-emerald-50/50 text-slate-700">
              <tr>
                <th className="py-2.5 px-3 font-semibold">#</th>
                <th className="py-2.5 px-3 font-semibold">Farmer &amp; Area</th>
                <th className="py-2.5 px-3 font-semibold">Crop &amp; Stage</th>
                <th className="py-2.5 px-3 font-semibold">Field Note &amp; Days Dry</th>
                <th className="py-2.5 px-3 font-semibold text-right">Est. Need</th>
                <th className="py-2.5 px-3 font-semibold text-right">Asked</th>
                <th className="py-2.5 px-3 font-semibold text-right">Urgency</th>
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
                  <tr key={r.id} className="hover:bg-emerald-50/30">
                    <td className="py-3 px-3 font-mono text-slate-500">#{r.id}</td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-[#0B3B36]">{r.farmer_code}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="font-semibold">{r.farmer_name}</span>
                      <div className="text-[11px] text-slate-500">{r.zone} · {r.field_name} ({r.area_ha} ha)</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-emerald-950">{t.crops[r.crop]}</div>
                      <div className="text-[11px] text-slate-500">{t.stages[r.crop_stage]}</div>
                    </td>
                    <td className="py-3 px-3 max-w-[220px]">
                      <div className="truncate text-slate-700" title={r.urgency_reason}>
                        {r.urgency_reason || 'Regular watering cycle'}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {r.days_since_irrigation} days since last water · {r.requested_date}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.estimated_demand_m3} m³
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-sky-900">
                      {r.requested_volume_m3} m³
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          r.priority_tier === 'Critical'
                            ? 'text-red-700 font-bold'
                            : r.priority_tier === 'High'
                            ? 'text-amber-700 font-bold'
                            : 'text-slate-700'
                        }
                      >
                        {r.priority_score} · {r.priority_tier === 'Critical' ? 'Urgent' : r.priority_tier}
                      </span>
                    </td>
                    <td className="py-3 px-3 capitalize font-semibold text-emerald-900">{r.status}</td>
                    {isOperator && (
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {r.status !== 'completed' ? (
                          <div className="inline-flex items-center gap-1.5">
                            {r.status !== 'approved' && r.status !== 'scheduled' && (
                              <button
                                type="button"
                                aria-label={`Approve request ${r.id}`}
                                onClick={() => handleStatusUpdate(r.id, 'approved')}
                                className="px-2.5 py-1 text-[11px] font-semibold text-emerald-900 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 rounded-lg inline-flex items-center gap-1 cursor-pointer"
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
                                className="px-2.5 py-1 text-[11px] font-semibold text-red-900 border border-red-300 bg-red-50 hover:bg-red-100 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                                <span>{t.requests.reject}</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Done</span>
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
