import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { FlaskConical, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import type { Language, MlEvaluationResult } from '../shared/types';

interface MlLabViewProps {
  language: Language;
}

export function MlLabView({ language }: MlLabViewProps) {
  const [data, setData] = useState<MlEvaluationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getMlEvaluation()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to run ML evaluation'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-10 bg-white border border-slate-200 rounded-xl text-center text-sm text-slate-500">
        Running chronological time-based split evaluation on synthetic dataset...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
        {error || 'Evaluation unavailable.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500">
          Section 5.5 Machine Learning Plan · Chronological Time-Based Split · Synthetic Benchmark Only
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-0.5">
          ML Demand Estimation vs. FAO-56 Baseline Lab
        </h1>
      </div>

      {/* Explicit Synthetic Data Safeguard Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-semibold">{data.dataset_label}</p>
          <p className="mt-1 leading-relaxed text-amber-900">
            {language === 'or' ? data.disclaimer_or : data.disclaimer_en}
          </p>
        </div>
      </div>

      {/* Model Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-cyan-800" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F2A3D]">Holdout Test Metrics ({data.split_method})</h2>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            Total: {data.total_samples} days · Train: {data.train_samples} · Test: {data.test_samples}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Model</th>
                <th className="py-2.5 px-3 font-semibold text-right">MAE (m³)</th>
                <th className="py-2.5 px-3 font-semibold text-right">RMSE (m³)</th>
                <th className="py-2.5 px-3 font-semibold text-right">R² Score</th>
                <th className="py-2.5 px-3 font-semibold">Governance Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {data.models.map((m) => (
                <tr key={m.name}>
                  <td className="py-3 px-3 font-semibold text-[#0F2A3D]">{m.name}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{m.mae_m3}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{m.rmse_m3}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{m.r2}</td>
                  <td className="py-3 px-3 text-slate-600">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Holdout Time-Series & Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0F2A3D] mb-1">
            Chronological Holdout Window (Days 46–60 · Synthetic)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Comparing Observed Synthetic Demand vs. FAO-56 Rule Baseline vs. Gradient Boosted Decision Stumps
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.test_series} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date_label" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit=" m³" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="observed_synthetic_m3"
                  name="Observed Synthetic (m³)"
                  stroke="#0F2A3D"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="rule_baseline_m3"
                  name="FAO-56 Rule Baseline (m³)"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="ml_gbr_m3"
                  name="Gradient Boosted Regressor (m³)"
                  stroke="#0E7490"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0F2A3D] mb-1">Feature Importance (Gain %)</h2>
          <p className="text-xs text-slate-500 mb-4">
            Relative variance reduction across 20 boosted stumps
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.feature_importance}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis dataKey="feature" type="category" width={125} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip />
                <Bar dataKey="weight_pct" name="Importance (%)" fill="#0E7490" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
