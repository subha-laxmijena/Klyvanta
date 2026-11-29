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
import { ShieldCheck, AlertTriangle, CheckCircle2, Download, Printer } from 'lucide-react';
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
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load audit data'))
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
    downloadCsv(`klyvanta-water-energy-audit-${data.schedule_date || 'demo'}.csv`, headers, rows);
  };

  if (loading) {
    return (
      <div className="p-10 bg-white border border-slate-200 rounded-xl text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
        {error || 'No audit data available.'}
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Schedule #{data.schedule_id ?? '—'} · {data.schedule_date ?? '—'} · {t.common.demoLabel}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-0.5">
            {t.audit.heading}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={handleExportAuditCsv}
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

      {/* Audit KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Planned vs Actual Volume</p>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-[#0F2A3D]">
            {data.kpis.total_actual_m3} / {data.kpis.total_planned_m3} m³
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Net variance: {data.kpis.planned_vs_actual_variance_pct > 0 ? '+' : ''}{data.kpis.planned_vs_actual_variance_pct}%
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Energy Use (Rough Est.)</p>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-[#0F2A3D]">
            {data.kpis.total_actual_kwh} / {data.kpis.total_planned_kwh} kWh
          </p>
          <p className="mt-1 text-xs text-slate-500">Specific energy: {data.kpis.kwh_per_m3} kWh/m³</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Flagged Discrepancies</p>
          <p className={`mt-2 text-xl font-bold font-mono tabular-nums ${data.kpis.exception_count > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            {data.kpis.exception_count}
          </p>
          <p className="mt-1 text-xs text-slate-500">Threshold: ±15% volume or &gt;25% kWh/m³</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Immutable Audit Events</p>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-[#0F2A3D]">
            {data.audit_events.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Append-only SQLite ledger</p>
        </div>
      </div>

      {/* Planned vs Actual Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#0F2A3D]">{t.audit.discrepanciesTitle}</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start no-print" role="group" aria-label="Filter audit rows">
            <button
              type="button"
              onClick={() => setOnlyExceptions(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                !onlyExceptions ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              All Slots ({data.readings_comparison.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyExceptions(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                onlyExceptions ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Flagged Only ({data.kpis.exception_count})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Slot &amp; Farmer</th>
                <th className="py-2.5 px-3 font-semibold text-right">Planned m³</th>
                <th className="py-2.5 px-3 font-semibold text-right">Actual m³</th>
                <th className="py-2.5 px-3 font-semibold text-right">Variance</th>
                <th className="py-2.5 px-3 font-semibold text-right">Runtime (min)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Energy (kWh)</th>
                <th className="py-2.5 px-3 font-semibold">Audit Status &amp; Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">{t.common.noRecords}</td>
                </tr>
              ) : (
                visibleRows.map((r) => (
                  <tr key={r.slot_id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">
                        <span className="font-mono">Slot #{r.slot_id}</span> · {r.farmer_code} ({r.farmer_name})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.zone} · {r.start_at}–{r.end_at} {r.source ? `· Source: ${r.source}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.planned_m3}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {r.actual_m3 !== null ? r.actual_m3 : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {r.variance_pct !== null ? (
                        <span className={r.exception_flag ? 'text-red-700 font-semibold' : 'text-emerald-700'}>
                          {r.variance_pct > 0 ? '+' : ''}{r.variance_pct}% ({r.variance_m3} m³)
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.actual_runtime_min !== null ? `${r.actual_runtime_min} / ${r.planned_runtime_min}` : `— / ${r.planned_runtime_min}`}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.actual_kwh !== null ? `${r.actual_kwh} / ${r.planned_kwh}` : `— / ${r.planned_kwh}`}
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      {r.actual_m3 === null ? (
                        <span className="text-slate-400">Awaiting reading</span>
                      ) : r.exception_flag ? (
                        <div>
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.audit.exceptionFlag}</span>
                          </span>
                          <p className="text-red-800 mt-0.5">{r.exception_reason}</p>
                          {r.operator_note && <p className="text-slate-600 mt-0.5">Note: {r.operator_note}</p>}
                        </div>
                      ) : (
                        <div>
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.audit.nominal}</span>
                          </span>
                          {r.operator_note && <p className="text-slate-500 mt-0.5">{r.operator_note}</p>}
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
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#0F2A3D] mb-1">
          Planned vs Recorded Energy Use by Slot (kWh — Rough Estimate Without Meter)
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Estimated kWh accounts for motor nameplate power ÷ efficiency/power factor. Never presented as utility-grade metered kWh unless meter source is selected.
        </p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={energyChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 12, fill: '#475569' }} unit=" kWh" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="PlannedKwh" name="Planned Energy (Est. kWh)" fill="#334155" radius={[4, 4, 0, 0]} />
              <Bar dataKey="ActualKwh" name="Recorded Energy (kWh)" fill="#0E7490" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Immutable Append-Only Audit Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-cyan-800" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F2A3D]">{t.audit.ledgerTitle}</h2>
        </div>
        <p className="text-xs text-slate-500">{t.audit.immutableNote}</p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Event #</th>
                <th className="py-2.5 px-3 font-semibold">Timestamp (UTC)</th>
                <th className="py-2.5 px-3 font-semibold">Actor &amp; Role</th>
                <th className="py-2.5 px-3 font-semibold">Action &amp; Entity</th>
                <th className="py-2.5 px-3 font-semibold">Reason / Trace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {data.audit_events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono text-slate-500">#{ev.id}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {ev.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-medium text-slate-900">{ev.actor_name}</span>
                    <span className="text-slate-400 mx-1">·</span>
                    <span className="capitalize text-slate-500">{ev.actor_role}</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#0F2A3D]">
                    {ev.action} <span className="text-slate-500">({ev.entity_type} #{ev.entity_id})</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 max-w-md">
                    {ev.reason || 'Recorded state mutation'}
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
