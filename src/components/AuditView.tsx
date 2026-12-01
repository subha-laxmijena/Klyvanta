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
import { ShieldCheck, AlertTriangle, CheckCircle2, Download, Printer, Droplets, Zap, FileCheck2 } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { downloadCsv } from '../utils/csv';
import type { Language } from '../shared/types';

interface AuditViewProps {
  language: Language;
}

type AuditPayload = Awaited<ReturnType<typeof api.getAudits>>;

export function AuditView({ language }: AuditViewProps) {
  const t = TRANSLATIONS[language];
  const [data, setData] = useState<AuditPayload | null>(null);
  const [onlyExceptions, setOnlyExceptions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getAudits(1)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load water check data'))
      .finally(() => setLoading(false));
  }, []);

  const handleExportAuditCsv = () => {
    if (!data) return;
    const headers = [
      'Slot ID',
      'Farmer Code',
      'Farmer Name',
      'Zone',
      'Planned m3',
      'Actual m3',
      'Variance m3',
      'Variance %',
      'Planned kWh',
      'Actual kWh',
      'Source',
      'Exception Flag',
      'Exception Reason',
      'Operator Note',
    ];
    const rows = data.readings_comparison.map((r) => [
      r.slot_id,
      r.farmer_code,
      r.farmer_name,
      r.zone,
      r.planned_m3,
      r.actual_m3 ?? '',
      r.variance_m3 ?? '',
      r.variance_pct ?? '',
      r.planned_kwh,
      r.actual_kwh ?? '',
      r.source ?? 'pending',
      r.exception_flag ? 'FLAGGED' : 'OK',
      r.exception_reason ?? '',
      r.operator_note,
    ]);
    downloadCsv(`krushjal-water-energy-audit-${data.schedule_date || 'report'}.csv`, headers, rows);
  };

  if (loading) {
    return (
      <div className="p-10 bg-white border border-emerald-950/10 rounded-2xl text-center text-sm text-slate-600">
        {t.common.loading}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-800">
        {error || 'No water check data available.'}
      </div>
    );
  }

  const visibleRows = onlyExceptions
    ? data.readings_comparison.filter((r) => r.exception_flag)
    : data.readings_comparison;

  const energyChartData = data.readings_comparison.map((r) => ({
    name: r.farmer_code,
    PlannedKwh: r.planned_kwh,
    ActualKwh: r.actual_kwh ?? 0,
  }));

  const hasIssues = data.kpis.exception_count > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            Schedule #{data.schedule_id ?? '—'} · {data.schedule_date ?? '—'} · {t.common.demoLabel}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B3B36] mt-0.5">
            {t.audit.heading}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {language === 'or'
              ? 'ପ୍ରତିଶ୍ରୁତି ଦିଆଯାଇଥିବା ପାଣି ଓ ଜମିରେ ପ୍ରକୃତ ପହଞ୍ଚିଥିବା ପାଣି ସହିତ ବିଜୁଳି ଖର୍ଚ୍ଚର ସଫା ତୁଳନା ଦେଖନ୍ତୁ।'
              : 'Compare promised water against actual water delivered to every farm, spot shortages early, and review permanent records.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={handleExportAuditCsv}
            className="px-3.5 py-2 text-xs font-semibold text-emerald-950 bg-white border border-emerald-950/15 hover:bg-emerald-50 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>{t.common.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B3B36] hover:bg-[#134E48] rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.common.printReport}</span>
          </button>
        </div>
      </div>

      {/* Color-Coded Audit KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-sky-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-sky-900">
              {language === 'or' ? 'ପହଞ୍ଚିଥିବା ବନାମ ପ୍ରତିଶ୍ରୁତି ପାଣି' : 'Water Delivered vs Promised'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2.5 text-xl font-bold font-mono tabular-nums text-sky-950">
            {data.kpis.total_actual_m3} / {data.kpis.total_planned_m3} m³
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Difference: {data.kpis.planned_vs_actual_variance_pct > 0 ? '+' : ''}
            {data.kpis.planned_vs_actual_variance_pct}%
          </p>
        </div>

        <div className="bg-white border border-amber-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-900">
              {language === 'or' ? 'ବିଜୁଳି ଖର୍ଚ୍ଚ (ଆନୁମାନିକ)' : 'Power Used (Rough Est.)'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2.5 text-xl font-bold font-mono tabular-nums text-amber-950">
            {data.kpis.total_actual_kwh} / {data.kpis.total_planned_kwh} kWh
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Power per m³: {data.kpis.kwh_per_m3} kWh/m³
          </p>
        </div>

        <div
          className={`bg-white rounded-2xl p-5 border ${
            hasIssues ? 'border-red-200/90' : 'border-emerald-200/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs font-semibold ${hasIssues ? 'text-red-900' : 'text-emerald-900'}`}>
              {language === 'or' ? 'ଯାଞ୍ଚ ଦରକାର ଥିବା ପାଳି' : 'Turns That Need a Check'}
            </p>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                hasIssues ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {hasIssues ? (
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
          </div>
          <p
            className={`mt-2.5 text-2xl font-bold font-mono tabular-nums ${
              hasIssues ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {data.kpis.exception_count}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Flagged if water is off by ±15% or power jumps &gt;25%
          </p>
        </div>

        <div className="bg-white border border-emerald-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-900">
              {language === 'or' ? 'ସ୍ଥାୟୀ ଖାତା ଲେଖା' : 'Permanent Log Entries'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-[#0B3B36]">
            {data.audit_events.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">Saved permanently (cannot be erased)</p>
        </div>
      </div>

      {/* Promised vs Delivered Table */}
      <section className="bg-white border border-emerald-950/10 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0B3B36]">{t.audit.discrepanciesTitle}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Green means the farm received its promised water. Red means the operator should check the canal line or pump.
            </p>
          </div>
          <div
            className="flex items-center gap-1 p-1 bg-emerald-50/80 border border-emerald-200/70 rounded-xl self-start no-print"
            role="group"
            aria-label="Filter audit rows"
          >
            <button
              type="button"
              onClick={() => setOnlyExceptions(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap transition-colors ${
                !onlyExceptions ? 'bg-[#0B3B36] text-white shadow-xs' : 'text-emerald-900 hover:bg-white/70'
              }`}
            >
              All Turns ({data.readings_comparison.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyExceptions(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap transition-colors ${
                onlyExceptions ? 'bg-red-700 text-white shadow-xs' : 'text-red-900 hover:bg-white/70'
              }`}
            >
              Needs Check ({data.kpis.exception_count})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-emerald-950/10 bg-[#F3F7F4] text-emerald-950">
              <tr>
                <th className="py-3 px-3 font-semibold">Pump Turn &amp; Farmer</th>
                <th className="py-3 px-3 font-semibold text-right">Promised (m³)</th>
                <th className="py-3 px-3 font-semibold text-right">Delivered (m³)</th>
                <th className="py-3 px-3 font-semibold text-right">Short / Extra</th>
                <th className="py-3 px-3 font-semibold text-right">Run Time (min)</th>
                <th className="py-3 px-3 font-semibold text-right">Power (kWh)</th>
                <th className="py-3 px-3 font-semibold">Status &amp; Operator Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-950/10 text-slate-800">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">{t.common.noRecords}</td>
                </tr>
              ) : (
                visibleRows.map((r) => (
                  <tr
                    key={r.slot_id}
                    className={`align-top transition-colors ${
                      r.exception_flag ? 'bg-red-50/35 hover:bg-red-50/60' : 'hover:bg-emerald-50/35'
                    }`}
                  >
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#0B3B36]">
                        <span className="font-mono">Turn #{r.slot_id}</span> · {r.farmer_code} ({r.farmer_name})
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {r.zone} · {r.start_at}–{r.end_at} {r.source ? `· Reading: ${r.source}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.planned_m3}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-sky-900">
                      {r.actual_m3 !== null ? r.actual_m3 : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {r.variance_pct !== null ? (
                        <span className={r.exception_flag ? 'text-red-700 font-bold' : 'text-emerald-700 font-semibold'}>
                          {r.variance_pct > 0 ? '+' : ''}{r.variance_pct}% ({r.variance_m3} m³)
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {r.actual_runtime_min !== null
                        ? `${r.actual_runtime_min} / ${r.planned_runtime_min}`
                        : `— / ${r.planned_runtime_min}`}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-900">
                      {r.actual_kwh !== null ? `${r.actual_kwh} / ${r.planned_kwh}` : `— / ${r.planned_kwh}`}
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      {r.actual_m3 === null ? (
                        <span className="text-slate-500">Waiting for pump run entry</span>
                      ) : r.exception_flag ? (
                        <div>
                          <span className="inline-flex items-center gap-1 font-bold text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.audit.exceptionFlag}</span>
                          </span>
                          <p className="text-red-900 mt-0.5">{r.exception_reason}</p>
                          {r.operator_note && <p className="text-slate-700 mt-0.5">Note: {r.operator_note}</p>}
                        </div>
                      ) : (
                        <div>
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.audit.nominal}</span>
                          </span>
                          {r.operator_note && <p className="text-slate-600 mt-0.5">{r.operator_note}</p>}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Energy Comparison Chart */}
      <section className="bg-white border border-amber-200/80 rounded-2xl p-6">
        <h2 className="text-base font-bold text-[#0B3B36] mb-1">
          {language === 'or'
            ? 'ଆଶା କରାଯାଇଥିବା ବିଜୁଳି ବନାମ ପ୍ରକୃତ ବିଜୁଳି (ଆନୁମାନିକ kWh)'
            : 'Expected Pump Power vs Recorded Power by Farm (kWh — Rough Estimate Without Meter)'}
        </h2>
        <p className="text-xs text-slate-600 mb-4">
          When no electric meter is connected, power is estimated from motor wattage and running hours — treated as a rough guide, not an official electricity bill.
        </p>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={energyChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155' }} />
              <YAxis tick={{ fontSize: 12, fill: '#334155' }} unit=" kWh" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="PlannedKwh" name="Expected Power (Est. kWh)" fill="#0B3B36" radius={[6, 6, 0, 0]} />
              <Bar dataKey="ActualKwh" name="Recorded Power (kWh)" fill="#D97706" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Permanent Append-Only Audit Ledger */}
      <section className="bg-white border border-emerald-950/10 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#0B3B36]">{t.audit.ledgerTitle}</h2>
        </div>
        <p className="text-xs text-slate-600">{t.audit.immutableNote}</p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-emerald-950/10 bg-[#F3F7F4] text-emerald-950">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Log #</th>
                <th className="py-2.5 px-3 font-semibold">Date &amp; Time (UTC)</th>
                <th className="py-2.5 px-3 font-semibold">Who Made the Change</th>
                <th className="py-2.5 px-3 font-semibold">What Happened</th>
                <th className="py-2.5 px-3 font-semibold">Reason Written</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-950/10 text-slate-800">
              {data.audit_events.map((ev) => (
                <tr key={ev.id} className="hover:bg-emerald-50/30">
                  <td className="py-2.5 px-3 font-mono text-slate-500">#{ev.id}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {ev.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-semibold text-slate-900">{ev.actor_name}</span>
                    <span className="text-slate-400 mx-1">·</span>
                    <span className="capitalize text-emerald-800">{ev.actor_role}</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#0B3B36]">
                    {ev.action} <span className="text-slate-500">({ev.entity_type} #{ev.entity_id})</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 max-w-md">
                    {ev.reason || 'Recorded change'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
