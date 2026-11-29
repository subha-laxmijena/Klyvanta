import React, { useEffect, useState } from 'react';
import { Droplets, CalendarClock, Bell, Send, CheckCircle2, AlertCircle, Lock } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { estimateCropWaterDemand } from '../shared/irrigationEngine';
import type { Language } from '../shared/types';

interface FarmerPortalViewProps {
  language: Language;
}

type FarmerMeData = Awaited<ReturnType<typeof api.getFarmerMe>>;

export function FarmerPortalView({ language }: FarmerPortalViewProps) {
  const t = TRANSLATIONS[language];
  const [data, setData] = useState<FarmerMeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    field_id: '',
    requested_date: new Date().toISOString().slice(0, 10),
    preferred_window: 'Morning (06:00–10:00)',
    urgency_reason: '',
    days_since_irrigation: '5',
  });

  const loadPortal = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFarmerMe();
      setData(res);
      if (res.farmer.fields[0] && !form.field_id) {
        setForm((prev) => ({ ...prev, field_id: String(res.farmer.fields[0].id) }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load farmer portal');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const selectedField = data?.farmer.fields.find((f) => String(f.id) === form.field_id) ?? data?.farmer.fields[0];
  const previewEst =
    selectedField && data
      ? estimateCropWaterDemand({
          crop: selectedField.crop,
          crop_stage: selectedField.crop_stage,
          area_ha: selectedField.area_ha,
          eto_mm_day: data.weather.eto_mm_day,
          effective_rainfall_mm: data.weather.effective_rainfall_mm,
          soil_type: selectedField.soil_type,
          soil_moisture_pct: selectedField.soil_moisture_pct,
          irrigation_interval_days: 3,
        })
      : null;

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedField) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.createRequest({
        field_id: selectedField.id,
        requested_date: form.requested_date,
        preferred_window: form.preferred_window,
        urgency_reason: form.urgency_reason,
        days_since_irrigation: Number(form.days_since_irrigation || 4),
      });
      setSuccess(
        language === 'or'
          ? `ଆପଣଙ୍କ ଅନୁରୋଧ #${res.id} ଦାଖଲ ହେଲା (FAO-56 ଆକଳନ: ${res.estimated_demand.volume_m3} m³)।`
          : `Irrigation request #${res.id} submitted (FAO-56 baseline estimate: ${res.estimated_demand.volume_m3} m³).`,
      );
      setForm((prev) => ({ ...prev, urgency_reason: '' }));
      await loadPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="p-10 bg-white border border-slate-200 rounded-xl text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">{error}</div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-cyan-800" aria-hidden="true" />
          <span>{t.farmerPortal.privacyNote}</span>
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-1">
          {t.farmerPortal.heading} — {data.farmer.name} ({data.farmer.farmer_code})
        </h1>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {/* Top Grid: My Scheduled Allocation + My Profile/Fields */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="w-4 h-4 text-cyan-800" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F2A3D]">{t.farmerPortal.myAllocation}</h2>
          </div>

          {data.my_slots.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              {language === 'or'
                ? 'ବର୍ତ୍ତମାନ ଆପଣଙ୍କ ପାଇଁ କୌଣସି ପମ୍ପ ସ୍ଲଟ୍ ନିର୍ଦ୍ଧାରିତ ହୋଇନାହିଁ। ତଳେ ଅନୁରୋଧ ଦାଖଲ କରନ୍ତୁ।'
                : 'No pump slot is currently assigned to your fields. Submit an irrigation request below.'}
            </p>
          ) : (
            <div className="space-y-4">
              {data.my_slots.map((slot) => (
                <div key={slot.id} className="border border-slate-200 rounded-lg p-4 bg-[#F9FBFC] space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-semibold text-cyan-900">
                        Slot #{slot.id} · Rank #{slot.priority_rank}
                      </span>
                      <p className="text-lg font-bold font-mono tabular-nums text-[#0F2A3D] mt-0.5">
                        {slot.start_at} – {slot.end_at}{' '}
                        <span className="text-xs font-normal text-slate-500">({slot.runtime_hours} h)</span>
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-lg font-bold text-cyan-900">{slot.allocated_m3} m³</p>
                      <p className="text-xs text-slate-500">
                        {language === 'or' ? 'ଅନୁରୋଧ' : 'Requested'}: {slot.requested_m3} m³
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed pt-2 border-t border-slate-200">
                    {language === 'or' ? slot.fairness_reason_or : slot.fairness_reason_en}
                  </p>

                  {slot.reading && (
                    <p className="text-xs font-mono tabular-nums text-slate-600 pt-1">
                      {language === 'or' ? 'ପ୍ରକୃତ ଯୋଗାଣ' : 'Recorded delivery'}: {slot.reading.actual_volume_m3} m³ (
                      {slot.reading.variance_pct > 0 ? '+' : ''}{slot.reading.variance_pct}%) · {slot.reading.source}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Droplets className="w-4 h-4 text-cyan-800" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#0F2A3D]">{t.farmerPortal.myFields}</h2>
            </div>

            <div className="text-xs text-slate-600 pb-3 border-b border-slate-200">
              <span className="font-mono font-semibold text-slate-900">{data.farmer.farmer_code}</span> ·{' '}
              {data.farmer.zone} · {data.scheme.name}
            </div>

            <div className="mt-3 space-y-3">
              {data.farmer.fields.map((fld) => (
                <div key={fld.id} className="text-xs space-y-1">
                  <p className="font-semibold text-slate-900">
                    {fld.field_name} · <span className="font-mono tabular-nums">{fld.area_ha} ha</span>
                  </p>
                  <p className="text-slate-600">
                    {t.crops[fld.crop]} · {t.stages[fld.crop_stage]}
                  </p>
                  <p className="text-slate-500">
                    {t.soils[fld.soil_type]}
                    {fld.soil_moisture_pct !== null ? ` · Soil moisture ${fld.soil_moisture_pct}%` : ''} · Sown {fld.sowing_date}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 text-xs text-slate-600">
            <p className="font-medium text-slate-800">{t.dashboard.weatherAdvisory}</p>
            <p className="mt-1 leading-relaxed">
              {language === 'or' ? data.weather.advisory_or : data.weather.advisory_en}
            </p>
          </div>
        </section>
      </div>

      {/* Submit New Irrigation Request + Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmitRequest} className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0F2A3D]">{t.farmerPortal.newRequest}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label htmlFor="fp-field" className="block text-slate-600 mb-1">
                {language === 'or' ? 'ଜମି ପ୍ଲଟ୍' : 'Field Plot'}
              </label>
              <select
                id="fp-field"
                value={form.field_id}
                onChange={(e) => setForm({ ...form, field_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {data.farmer.fields.map((fld) => (
                  <option key={fld.id} value={fld.id}>
                    {fld.field_name} ({t.crops[fld.crop]}, {fld.area_ha} ha)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fp-date" className="block text-slate-600 mb-1">
                {language === 'or' ? 'ଆବଶ୍ୟକ ତାରିଖ' : 'Requested Date'}
              </label>
              <input
                id="fp-date"
                type="date"
                required
                value={form.requested_date}
                onChange={(e) => setForm({ ...form, requested_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="fp-window" className="block text-slate-600 mb-1">
                {language === 'or' ? 'ପସନ୍ଦର ସମୟ' : 'Preferred Window'}
              </label>
              <select
                id="fp-window"
                value={form.preferred_window}
                onChange={(e) => setForm({ ...form, preferred_window: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Morning (06:00–10:00)">Morning (06:00–10:00)</option>
                <option value="Midday (10:00–14:00)">Midday (10:00–14:00)</option>
                <option value="Afternoon (14:00–18:00)">Afternoon (14:00–18:00)</option>
              </select>
            </div>
            <div>
              <label htmlFor="fp-days" className="block text-slate-600 mb-1">
                {language === 'or' ? 'ଶେଷ ଜଳସେଚନ ପରଠାରୁ ଦିନ' : 'Days Since Last Irrigation'}
              </label>
              <input
                id="fp-days"
                type="number"
                min={0}
                max={30}
                value={form.days_since_irrigation}
                onChange={(e) => setForm({ ...form, days_since_irrigation: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="fp-urgency" className="block text-slate-600 mb-1">
                {language === 'or' ? 'ଜରୁରୀ କାରଣ / ଜମି ସ୍ଥିତି' : 'Urgency Reason / Field Condition'}
              </label>
              <input
                id="fp-urgency"
                type="text"
                placeholder={
                  language === 'or'
                    ? 'ଉଦାହରଣ: ଧାନ ଫୁଲ ଅବସ୍ଥାରେ ମାଟି ଫାଟି ଯାଉଛି'
                    : 'e.g. Flowering stage, topsoil drying'
                }
                value={form.urgency_reason}
                onChange={(e) => setForm({ ...form, urgency_reason: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {previewEst && (
            <div className="p-3 rounded-lg bg-[#F8FAFB] border border-slate-200 text-xs text-slate-700">
              <p className="font-semibold text-[#0F2A3D]">
                FAO-56 Estimated Water Need:{' '}
                <span className="font-mono tabular-nums text-cyan-900">{previewEst.volume_m3} m³</span>
              </p>
              <p className="font-mono text-[11px] text-slate-500 mt-1">{previewEst.formula_summary}</p>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F2A3D] hover:bg-[#163B54] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.requests.submitRequest}</span>
            </button>
          </div>
        </form>

        {/* Farmer Notices */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-cyan-800" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F2A3D]">{t.farmerPortal.notices}</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {data.notices.map((n) => (
              <div key={n.id} className="py-3 first:pt-0 text-xs">
                <p className="font-semibold text-slate-900">
                  {language === 'or' ? n.title_or : n.title_en}
                </p>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  {language === 'or' ? n.body_or : n.body_en}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* My Request History */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-base font-semibold text-[#0F2A3D] mb-3">{t.farmerPortal.myRequests}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Req #</th>
                <th className="py-2.5 px-3 font-semibold">Date &amp; Window</th>
                <th className="py-2.5 px-3 font-semibold">Crop &amp; Field</th>
                <th className="py-2.5 px-3 font-semibold text-right">Est. Need</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {data.requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-3 font-mono text-slate-500">#{r.id}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    {r.requested_date} · <span className="font-sans text-slate-500">{r.preferred_window}</span>
                  </td>
                  <td className="py-2.5 px-3">
                    {t.crops[r.crop]} · {r.field_name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">{r.requested_volume_m3} m³</td>
                  <td className="py-2.5 px-3 capitalize font-medium text-[#0F2A3D]">{r.status}</td>
                  <td className="py-2.5 px-3 text-slate-600">{r.approval_note || r.urgency_reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
