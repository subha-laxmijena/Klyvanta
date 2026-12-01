import React, { useEffect, useState } from 'react';
import {
  Droplets,
  CalendarClock,
  Bell,
  Send,
  CheckCircle2,
  AlertCircle,
  Lock,
  Sprout,
  Sun,
} from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { estimateCropWaterDemand } from '../shared/irrigationEngine';
import { buildFriendlyWaterSummary } from '../shared/plainLanguage';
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

  const estPumpHours = previewEst ? (previewEst.volume_m3 / 45).toFixed(1) : '0';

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
          ? `ଆପଣଙ୍କ ପାଣି ଅନୁରୋଧ #${res.id} ପଠାଗଲା (ଆନୁମାନିକ ଦରକାର: ${res.estimated_demand.volume_m3} m³)।`
          : `Your water request #${res.id} has been sent! (Estimated crop need: ${res.estimated_demand.volume_m3} m³).`,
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
      <div className="p-10 bg-white border border-emerald-950/10 rounded-2xl text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-800">{error}</div>
    );
  }

  if (!data) return null;

  const primarySlot = data.my_slots[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Warm Welcoming Farmer Hero Card with Big Clock & 3-Step Field Checklist */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0B3B36] via-[#0F5A4F] to-[#0E7490] text-white p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-amber-200 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.farmerPortal.privacyNote}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-2">
              {t.farmerPortal.heading}, {data.farmer.name} ({data.farmer.farmer_code})
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 mt-1">
              {data.farmer.zone} · {data.scheme.name}
            </p>
          </div>

          {primarySlot && (
            <div className="bg-white/12 border border-white/20 rounded-2xl px-5 py-4 min-w-[260px]">
              <p className="text-xs font-semibold text-amber-200">{t.farmerPortal.myAllocation}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                {primarySlot.start_at} – {primarySlot.end_at}
              </p>
              <p className="text-sm font-mono tabular-nums text-sky-200 mt-0.5">
                {primarySlot.allocated_m3} m³ ({primarySlot.runtime_hours} h) · Turn #{primarySlot.priority_rank}
              </p>
            </div>
          )}
        </div>

        {/* Simple 3-step visual instructions anyone can follow */}
        {primarySlot && (
          <div className="mt-6 pt-5 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-white/10 p-3.5">
              <p className="font-bold text-amber-200">
                {language === 'or' ? '୧. ୫ ମିନିଟ୍ ଆଗରୁ ପହଞ୍ଚନ୍ତୁ' : '1. Reach 5 Minutes Early'}
              </p>
              <p className="text-emerald-50/90 mt-1">
                {language === 'or'
                  ? `${primarySlot.start_at} ପୂର୍ବରୁ ନିଜ ଜମି ନାଳ ମୁହଁ ଖୋଲନ୍ତୁ।`
                  : `Open your field water inlet just before ${primarySlot.start_at}.`}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-3.5">
              <p className="font-bold text-sky-200">
                {language === 'or' ? '୨. ପମ୍ପ ପାଣି ଜମିକୁ ଯିବ' : '2. Water Flows to Your Crop'}
              </p>
              <p className="text-emerald-50/90 mt-1">
                {language === 'or'
                  ? `ଆପଣଙ୍କ ଭାଗ: ${primarySlot.allocated_m3} m³ (${primarySlot.runtime_hours} ଘଣ୍ଟା)।`
                  : `Your fair share is ${primarySlot.allocated_m3} m³ over ${primarySlot.runtime_hours} hours.`}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-3.5">
              <p className="font-bold text-emerald-200">
                {language === 'or' ? '୩. ସମୟ ସରିଲେ ନାଳ ବନ୍ଦ କରନ୍ତୁ' : '3. Close Gate When Turn Ends'}
              </p>
              <p className="text-emerald-50/90 mt-1">
                {language === 'or'
                  ? `${primarySlot.end_at} ରେ ପରବର୍ତ୍ତୀ ଚାଷୀଙ୍କ ପାଳି ଆରମ୍ଭ ହେବ।`
                  : `Your turn finishes at ${primarySlot.end_at} so the next neighbor gets water on time.`}
              </p>
            </div>
          </div>
        )}
      </section>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {/* Middle Grid: Turn Details + My Farm & Rain */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-sky-200/80 rounded-2xl p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#0B3B36]">{t.farmerPortal.myAllocation}</h2>
          </div>

          {data.my_slots.length === 0 ? (
            <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-4">
              {language === 'or'
                ? 'ବର୍ତ୍ତମାନ ଆପଣଙ୍କ ପାଇଁ କୌଣସି ପମ୍ପ ପାଳି ନିର୍ଦ୍ଧାରିତ ହୋଇନାହିଁ। ତଳେ ପାଣି ଅନୁରୋଧ ପଠାନ୍ତୁ।'
                : 'No pump turn is set for your farm yet. Use the green form below to ask for water.'}
            </p>
          ) : (
            <div className="space-y-4">
              {data.my_slots.map((slot) => (
                <div key={slot.id} className="border border-sky-200/70 rounded-xl p-5 bg-sky-50/50 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-bold text-sky-900">
                        Turn #{slot.priority_rank} · Slot #{slot.id}
                      </span>
                      <p className="text-xl font-bold font-mono tabular-nums text-[#0B3B36] mt-0.5">
                        {slot.start_at} – {slot.end_at}{' '}
                        <span className="text-xs font-normal text-slate-600">({slot.runtime_hours} h)</span>
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-xl font-bold text-sky-900">{slot.allocated_m3} m³</p>
                      <p className="text-xs text-slate-600">
                        {language === 'or' ? 'ଅନୁରୋଧ' : 'Asked'}: {slot.requested_m3} m³
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-800 leading-relaxed pt-3 border-t border-sky-200/70">
                    {language === 'or' ? slot.fairness_reason_or : slot.fairness_reason_en}
                  </p>

                  {slot.reading && (
                    <div className="p-3 rounded-lg bg-white border border-sky-200/70 text-xs font-mono tabular-nums text-slate-800">
                      {language === 'or' ? 'ଜମିରେ ପହଞ୍ଚିଥିବା ପାଣି' : 'Water actually delivered'}:{' '}
                      <strong className={slot.reading.exception_flag ? 'text-red-700' : 'text-emerald-700'}>
                        {slot.reading.actual_volume_m3} m³ ({slot.reading.variance_pct > 0 ? '+' : ''}
                        {slot.reading.variance_pct}%)
                      </strong>{' '}
                      · {slot.reading.source}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-emerald-200/80 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Sprout className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold text-[#0B3B36]">{t.farmerPortal.myFields}</h2>
            </div>

            <div className="space-y-3">
              {data.farmer.fields.map((fld) => (
                <div key={fld.id} className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/70 text-xs space-y-1.5">
                  <p className="text-sm font-bold text-emerald-950">
                    {fld.field_name} · <span className="font-mono tabular-nums">{fld.area_ha} ha</span>
                  </p>
                  <p className="font-semibold text-emerald-900">
                    {t.crops[fld.crop]} · {t.stages[fld.crop_stage]}
                  </p>
                  <p className="text-slate-600">
                    {t.soils[fld.soil_type]}
                    {fld.soil_moisture_pct !== null ? ` · Soil moisture ${fld.soil_moisture_pct}%` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs">
            <p className="font-bold text-amber-950 flex items-center gap-1.5">
              <Sun className="w-4 h-4 text-amber-700" aria-hidden="true" />
              <span>{t.dashboard.weatherAdvisory}</span>
            </p>
            <p className="mt-1.5 text-amber-950/90 leading-relaxed">
              {language === 'or' ? data.weather.advisory_or : data.weather.advisory_en}
            </p>
          </div>
        </section>
      </div>

      {/* Ask for Water Form + Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmitRequest} className="lg:col-span-7 bg-white border border-emerald-950/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#0B3B36]">{t.farmerPortal.newRequest}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label htmlFor="fp-field" className="block text-slate-700 font-semibold mb-1">
                {language === 'or' ? 'ଆପଣଙ୍କ ଜମି ବାଛନ୍ତୁ' : 'Choose Your Farm Plot'}
              </label>
              <select
                id="fp-field"
                value={form.field_id}
                onChange={(e) => setForm({ ...form, field_id: e.target.value })}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white"
              >
                {data.farmer.fields.map((fld) => (
                  <option key={fld.id} value={fld.id}>
                    {fld.field_name} ({t.crops[fld.crop]}, {fld.area_ha} ha)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fp-date" className="block text-slate-700 font-semibold mb-1">
                {language === 'or' ? 'କେଉଁ ଦିନ ପାଣି ଦରକାର?' : 'Which Day Do You Need Water?'}
              </label>
              <input
                id="fp-date"
                type="date"
                required
                value={form.requested_date}
                onChange={(e) => setForm({ ...form, requested_date: e.target.value })}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label htmlFor="fp-window" className="block text-slate-700 font-semibold mb-1">
                {language === 'or' ? 'କେଉଁ ସମୟ ଭଲ ହେବ?' : 'Best Time of Day for You'}
              </label>
              <select
                id="fp-window"
                value={form.preferred_window}
                onChange={(e) => setForm({ ...form, preferred_window: e.target.value })}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white"
              >
                <option value="Morning (06:00–10:00)">Morning (06:00–10:00)</option>
                <option value="Midday (10:00–14:00)">Midday (10:00–14:00)</option>
                <option value="Afternoon (14:00–18:00)">Afternoon (14:00–18:00)</option>
              </select>
            </div>
            <div>
              <label htmlFor="fp-days" className="block text-slate-700 font-semibold mb-1">
                {language === 'or' ? 'ଶେଷ ଥର କେତେ ଦିନ ଆଗରୁ ପାଣି ଦେଇଥିଲେ?' : 'Days Since Last Watering'}
              </label>
              <input
                id="fp-days"
                type="number"
                min={0}
                max={30}
                value={form.days_since_irrigation}
                onChange={(e) => setForm({ ...form, days_since_irrigation: e.target.value })}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="fp-urgency" className="block text-slate-700 font-semibold mb-1">
                {language === 'or' ? 'ଜମିର ସ୍ଥିତି (ଯଦି ଜରୁରୀ ଥାଏ)' : 'Tell the Operator About Your Crop (Optional)'}
              </label>
              <input
                id="fp-urgency"
                type="text"
                placeholder={
                  language === 'or'
                    ? 'ଉଦାହରଣ: ଧାନ ଫୁଲ ଅବସ୍ଥାରେ ମାଟି ଶୁଖିଯାଉଛି'
                    : 'e.g. Paddy is flowering and topsoil is cracking'
                }
                value={form.urgency_reason}
                onChange={(e) => setForm({ ...form, urgency_reason: e.target.value })}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          {previewEst && selectedField && data && (
            <div className="p-4 rounded-xl bg-sky-50 border border-sky-200/80 text-xs text-sky-950 space-y-1.5">
              <p className="text-sm font-bold">
                {language === 'or' ? 'ଆପଣଙ୍କ ଫସଲକୁ ଆନୁମାନିକ ପାଣି ଦରକାର:' : 'Estimated Water Your Crop Needs:'}{' '}
                <span className="font-mono tabular-nums text-sky-800">
                  {previewEst.volume_m3} m³ (~{estPumpHours} h of pump)
                </span>
              </p>
              <p className="text-xs text-sky-900/90 leading-relaxed">
                {buildFriendlyWaterSummary({
                  language,
                  crop: selectedField.crop,
                  cropStage: selectedField.crop_stage,
                  areaHa: selectedField.area_ha,
                  rainMm: data.weather.effective_rainfall_mm,
                  volumeM3: previewEst.volume_m3,
                  pumpHours: estPumpHours,
                })}
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>{t.requests.submitRequest}</span>
            </button>
          </div>
        </form>

        {/* Messages & Rain Updates */}
        <section className="lg:col-span-5 bg-white border border-emerald-950/10 rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#0B3B36]">{t.farmerPortal.notices}</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {data.notices.map((n) => (
              <div key={n.id} className="py-3 first:pt-0 text-xs">
                <p className="font-bold text-slate-900">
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

      {/* Past Water Requests */}
      <section className="bg-white border border-emerald-950/10 rounded-2xl p-5">
        <h2 className="text-base font-bold text-[#0B3B36] mb-3">{t.farmerPortal.myRequests}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-emerald-50/60 text-slate-700">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Req #</th>
                <th className="py-2.5 px-3 font-semibold">Date &amp; Time</th>
                <th className="py-2.5 px-3 font-semibold">Crop &amp; Farm</th>
                <th className="py-2.5 px-3 font-semibold text-right">Water Needed</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {data.requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-3 font-mono text-slate-500">#{r.id}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    {r.requested_date} · <span className="font-sans text-slate-600">{r.preferred_window}</span>
                  </td>
                  <td className="py-2.5 px-3">
                    {t.crops[r.crop]} · {r.field_name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-sky-900">
                    {r.requested_volume_m3} m³
                  </td>
                  <td className="py-2.5 px-3 capitalize font-semibold text-emerald-800">{r.status}</td>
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
