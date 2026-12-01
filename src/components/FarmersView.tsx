import React, { useEffect, useState } from 'react';
import { UserPlus, Search, CheckCircle2, AlertCircle, Sprout, MapPin, Users } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import type { AuthUser, CropStage, CropType, FarmerRecord, Language, SoilType } from '../shared/types';

interface FarmersViewProps {
  user: AuthUser;
  language: Language;
}

export function FarmersView({ user, language }: FarmersViewProps) {
  const t = TRANSLATIONS[language];
  const isOperator = user.role === 'operator';
  const [farmers, setFarmers] = useState<FarmerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    farmer_code: 'FRM-106',
    name: '',
    zone: 'Zone C',
    field_name: 'Plot C-09',
    area_ha: '0.8',
    crop: 'paddy' as CropType,
    crop_stage: 'vegetative' as CropStage,
    soil_type: 'clay_loam' as SoilType,
    sowing_date: new Date().toISOString().slice(0, 10),
    soil_moisture_pct: '42',
    preferred_language: 'or' as Language,
  });

  const loadFarmers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFarmers();
      setFarmers(res.farmers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load farmer list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFarmers();
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await api.createFarmer({
        ...form,
        area_ha: Number(form.area_ha),
        soil_moisture_pct: form.soil_moisture_pct === '' ? null : Number(form.soil_moisture_pct),
      });
      setSuccess(`Farmer ${form.farmer_code.toUpperCase()} has been added and saved to the permanent log.`);
      setShowAddForm(false);
      setForm((prev) => ({
        ...prev,
        farmer_code: `FRM-${106 + farmers.length}`,
        name: '',
      }));
      await loadFarmers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add farmer');
    } finally {
      setSubmitting(false);
    }
  };

  const zones = Array.from(new Set(farmers.map((f) => f.zone))).sort();
  const totalHa = farmers.reduce((sum, f) => sum + f.field_area_ha, 0);
  const filtered = farmers.filter((f) => {
    if (zoneFilter !== 'all' && f.zone !== zoneFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.farmer_code.toLowerCase().includes(q) ||
      f.name.toLowerCase().includes(q) ||
      f.fields.some((fld) => fld.crop.toLowerCase().includes(q) || fld.field_name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            Mahanadi Village Project · Village Website
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B3B36] mt-0.5">
            {t.nav.farmers}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {language === 'or'
              ? 'ଏହି କେନାଲ ଅଧୀନରେ ଥିବା ସବୁ ଚାଷୀ, ତାଙ୍କ ଜମିର ଆକାର, ଫସଲ ଓ ମାଟିର ଅବସ୍ଥା ଦେଖନ୍ତୁ।'
              : 'See every registered farmer under this canal pump, their crop, soil wetness, and when their farm was last watered.'}
          </p>
        </div>

        {isOperator ? (
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>
              {showAddForm
                ? t.common.cancel
                : language === 'or'
                  ? 'ନୂଆ ଚାଷୀ ଓ ଜମି ଯୋଡ଼ନ୍ତୁ'
                  : 'Add New Farmer & Farm'}
            </span>
          </button>
        ) : (
          <span className="text-xs font-medium text-slate-600 bg-white border border-emerald-950/10 rounded-xl px-3 py-2">
            {t.common.readOnlyBadge} · Contact details protected
          </span>
        )}
      </div>

      {/* Quick Colorful Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-emerald-200/80 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">
              {language === 'or' ? 'ମୋଟ ପଞ୍ଜୀକୃତ ଚାଷୀ' : 'Registered Farmers'}
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#0B3B36]">{farmers.length}</p>
          </div>
        </div>
        <div className="bg-white border border-sky-200/80 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">
              {language === 'or' ? 'ମୋଟ ଚାଷ ଜମି' : 'Total Farm Land Covered'}
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-sky-900">{totalHa.toFixed(2)} ha</p>
          </div>
        </div>
        <div className="bg-white border border-amber-200/80 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">
              {language === 'or' ? 'କେନାଲ ଅଞ୍ଚଳ (ଜୋନ୍)' : 'Canal Zones Served'}
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-amber-900">{zones.length}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {showAddForm && isOperator && (
        <form onSubmit={handleRegister} className="bg-white border border-emerald-200 rounded-2xl p-6 space-y-4 shadow-xs">
          <div>
            <h2 className="text-base font-bold text-[#0B3B36]">
              {language === 'or' ? 'ନୂଆ ଚାଷୀ ଓ ଜମି ବିବରଣୀ ଲେଖନ୍ତୁ' : 'Add a New Farmer & Field'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Give each farmer a simple village ID (like FRM-106).
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label htmlFor="f-code" className="block font-medium text-slate-700 mb-1">Farmer ID</label>
              <input
                id="f-code"
                required
                value={form.farmer_code}
                onChange={(e) => setForm({ ...form, farmer_code: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
            <div>
              <label htmlFor="f-name" className="block font-medium text-slate-700 mb-1">Farmer Name</label>
              <input
                id="f-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Debasis Swain"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
            <div>
              <label htmlFor="f-zone" className="block font-medium text-slate-700 mb-1">Canal Zone</label>
              <select
                id="f-zone"
                value={form.zone}
                onChange={(e) => setForm({ ...form, zone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              >
                <option value="Zone A">Zone A (Head Canal)</option>
                <option value="Zone B">Zone B (Middle Canal)</option>
                <option value="Zone C">Zone C (Tail End)</option>
              </select>
            </div>
            <div>
              <label htmlFor="f-area" className="block font-medium text-slate-700 mb-1">Farm Size (hectares)</label>
              <input
                id="f-area"
                type="number"
                required
                min={0.05}
                max={50}
                step="any"
                value={form.area_ha}
                onChange={(e) => setForm({ ...form, area_ha: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label htmlFor="f-field" className="block font-medium text-slate-700 mb-1">Field / Plot Name</label>
              <input
                id="f-field"
                required
                value={form.field_name}
                onChange={(e) => setForm({ ...form, field_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label htmlFor="f-crop" className="block font-medium text-slate-700 mb-1">Crop Grown</label>
              <select
                id="f-crop"
                value={form.crop}
                onChange={(e) => setForm({ ...form, crop: e.target.value as CropType })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              >
                {Object.entries(t.crops).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-stage" className="block font-medium text-slate-700 mb-1">Crop Growth Stage</label>
              <select
                id="f-stage"
                value={form.crop_stage}
                onChange={(e) => setForm({ ...form, crop_stage: e.target.value as CropStage })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              >
                {Object.entries(t.stages).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-soil" className="block font-medium text-slate-700 mb-1">Soil Type</label>
              <select
                id="f-soil"
                value={form.soil_type}
                onChange={(e) => setForm({ ...form, soil_type: e.target.value as SoilType })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              >
                {Object.entries(t.soils).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-60"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Search & Zone segmented filter */}
      <div className="bg-white border border-emerald-950/10 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search farmers by ID, name, or crop"
              placeholder={
                language === 'or'
                  ? 'ଚାଷୀ ID, ନାମ କିମ୍ବା ଫସଲ ଖୋଜନ୍ତୁ...'
                  : 'Find farmer by ID, name, or crop...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-emerald-950/15 rounded-xl bg-emerald-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-emerald-50/80 border border-emerald-200/70 rounded-xl self-start"
            role="group"
            aria-label="Filter by zone"
          >
            {['all', ...zones].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  zoneFilter === z
                    ? 'bg-[#0B3B36] text-white shadow-xs'
                    : 'text-emerald-900 hover:bg-white/70'
                }`}
              >
                {z === 'all' ? t.common.all : z}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-emerald-950/10 bg-[#F3F7F4] text-emerald-950">
              <tr>
                <th className="py-3 px-3 font-semibold">Farmer ID</th>
                <th className="py-3 px-3 font-semibold">Farmer &amp; Language</th>
                <th className="py-3 px-3 font-semibold">Zone</th>
                <th className="py-3 px-3 font-semibold">Crop &amp; Plot</th>
                <th className="py-3 px-3 font-semibold">Growth Stage</th>
                <th className="py-3 px-3 font-semibold">Soil &amp; Moisture</th>
                <th className="py-3 px-3 font-semibold text-right">Farm Size (ha)</th>
                <th className="py-3 px-3 font-semibold text-right">Last Watered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-950/10 text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">{t.common.loading}</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">{t.common.noRecords}</td>
                </tr>
              ) : (
                filtered.map((f) => {
                  const fld = f.fields[0];
                  const moisture = fld?.soil_moisture_pct;
                  return (
                    <tr key={f.id} className="hover:bg-emerald-50/40 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#0B3B36]">{f.farmer_code}</td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-900">{f.name}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-emerald-800 font-medium">
                          {f.preferred_language === 'or' ? 'ଓଡ଼ିଆ' : 'EN'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-sky-900">{f.zone}</td>
                      <td className="py-3 px-3">
                        {fld ? (
                          <span>
                            <span className="font-semibold text-emerald-900">{t.crops[fld.crop]}</span>
                            <span className="text-slate-400 mx-1">·</span>
                            <span className="text-slate-600">{fld.field_name}</span>
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-700">{fld ? t.stages[fld.crop_stage] : '—'}</td>
                      <td className="py-3 px-3 text-slate-700">
                        {fld ? (
                          <div className="space-y-1">
                            <div>{t.soils[fld.soil_type]}</div>
                            {moisture !== null && moisture !== undefined && (
                              <div className="flex items-center gap-2">
                                <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      moisture < 35
                                        ? 'bg-amber-500'
                                        : moisture < 55
                                          ? 'bg-sky-600'
                                          : 'bg-emerald-600'
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(8, moisture))}%` }}
                                  />
                                </div>
                                <span className="font-mono tabular-nums text-[11px] text-slate-600">
                                  {moisture}% wet
                                </span>
                              </div>
                            )}
                          </div>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0B3B36]">
                        {f.field_area_ha.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {f.last_irrigated_at}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
