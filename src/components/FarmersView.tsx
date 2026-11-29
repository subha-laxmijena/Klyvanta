import React, { useEffect, useState } from 'react';
import { UserPlus, Search, CheckCircle2, AlertCircle } from 'lucide-react';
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
      setError(err instanceof Error ? err.message : 'Failed to load farmer registry');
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
      setSuccess(`Farmer ${form.farmer_code.toUpperCase()} registered and logged to audit trail.`);
      setShowAddForm(false);
      setForm((prev) => ({
        ...prev,
        farmer_code: `FRM-${106 + farmers.length}`,
        name: '',
      }));
      await loadFarmers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register farmer');
    } finally {
      setSubmitting(false);
    }
  };

  const zones = Array.from(new Set(farmers.map((f) => f.zone))).sort();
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Mahanadi Demo Unit 01 · Minimised Demo IDs (Privacy Protected)
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-0.5">
            {t.nav.farmers}
          </h1>
        </div>

        {isOperator ? (
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F2A3D] hover:bg-[#163B54] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showAddForm ? t.common.cancel : 'Register Farmer & Field'}</span>
          </button>
        ) : (
          <span className="text-xs text-slate-500">{t.common.readOnlyBadge} · Contact fields protected</span>
        )}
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

      {showAddForm && isOperator && (
        <form onSubmit={handleRegister} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F2A3D]">Register New Farmer &amp; Field Plot</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label htmlFor="f-code" className="block text-slate-600 mb-1">Demo Farmer ID</label>
              <input
                id="f-code"
                required
                value={form.farmer_code}
                onChange={(e) => setForm({ ...form, farmer_code: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="f-name" className="block text-slate-600 mb-1">Farmer Name</label>
              <input
                id="f-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Debasis Swain"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="f-zone" className="block text-slate-600 mb-1">Distribution Zone</label>
              <select
                id="f-zone"
                value={form.zone}
                onChange={(e) => setForm({ ...form, zone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Zone A">Zone A</option>
                <option value="Zone B">Zone B</option>
                <option value="Zone C">Zone C</option>
              </select>
            </div>
            <div>
              <label htmlFor="f-area" className="block text-slate-600 mb-1">Field Area (ha)</label>
              <input
                id="f-area"
                type="number"
                required
                min={0.05}
                max={50}
                step="0.1"
                value={form.area_ha}
                onChange={(e) => setForm({ ...form, area_ha: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="f-field" className="block text-slate-600 mb-1">Field Plot Name</label>
              <input
                id="f-field"
                required
                value={form.field_name}
                onChange={(e) => setForm({ ...form, field_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="f-crop" className="block text-slate-600 mb-1">Crop</label>
              <select
                id="f-crop"
                value={form.crop}
                onChange={(e) => setForm({ ...form, crop: e.target.value as CropType })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(t.crops).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-stage" className="block text-slate-600 mb-1">Crop Stage</label>
              <select
                id="f-stage"
                value={form.crop_stage}
                onChange={(e) => setForm({ ...form, crop_stage: e.target.value as CropStage })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(t.stages).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-soil" className="block text-slate-600 mb-1">Soil Type</label>
              <select
                id="f-soil"
                value={form.soil_type}
                onChange={(e) => setForm({ ...form, soil_type: e.target.value as SoilType })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(t.soils).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-cyan-800 hover:bg-cyan-900 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Search & Zone segmented filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search farmers by ID, name, or crop"
              placeholder="Search Farmer ID, name, or crop..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-700/30"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start" role="group" aria-label="Filter by zone">
            {['all', ...zones].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  zoneFilter === z ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {z === 'all' ? t.common.all : z}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Farmer ID</th>
                <th className="py-2.5 px-3 font-semibold">Name &amp; Language</th>
                <th className="py-2.5 px-3 font-semibold">Zone</th>
                <th className="py-2.5 px-3 font-semibold">Plot &amp; Crop</th>
                <th className="py-2.5 px-3 font-semibold">Crop Stage</th>
                <th className="py-2.5 px-3 font-semibold">Soil / Moisture</th>
                <th className="py-2.5 px-3 font-semibold text-right">Area (ha)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Last Irrigated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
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
                  return (
                    <tr key={f.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-mono font-semibold text-[#0F2A3D]">{f.farmer_code}</td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-slate-900">{f.name}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-slate-500">{f.preferred_language === 'or' ? 'ଓଡ଼ିଆ' : 'EN'}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{f.zone}</td>
                      <td className="py-3 px-3">
                        {fld ? (
                          <span>
                            <span className="font-medium">{t.crops[fld.crop]}</span>
                            <span className="text-slate-400 mx-1">·</span>
                            <span className="text-slate-500">{fld.field_name}</span>
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-700">{fld ? t.stages[fld.crop_stage] : '—'}</td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums">
                        {fld ? (
                          <>
                            {t.soils[fld.soil_type]}
                            {fld.soil_moisture_pct !== null ? ` · ${fld.soil_moisture_pct}%` : ''}
                          </>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">{f.field_area_ha.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">{f.last_irrigated_at}</td>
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
