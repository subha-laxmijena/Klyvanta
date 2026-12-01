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
import { FlaskConical, TrendingDown, CheckCircle2, Sparkles } from 'lucide-react';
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
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to run forecast check'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-10 bg-white border border-emerald-950/10 rounded-2xl text-center text-sm text-slate-600">
        {language === 'or'
          ? 'ପାଣି ପୂର୍ବାନୁମାନ ଯାଞ୍ଚ ଲୋଡ୍ ହେଉଛି...'
          : 'Loading village water forecast comparison...'}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-800">
        {error || 'Forecast check unavailable.'}
      </div>
    );
  }

  const bestModel = [...data.models].sort((a, b) => a.mae_m3 - b.mae_m3)[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-medium text-emerald-800">
          {language === 'or'
            ? 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପ · ଗ୍ରାମ ୱେବସାଇଟ୍'
            : 'Mahanadi Village Project · Village Website'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B3B36] mt-0.5">
          {language === 'or'
            ? 'ସ୍ମାର୍ଟ ପାଣି ପୂର୍ବାନୁମାନ ଯାଞ୍ଚ'
            : 'Smart Water Forecast Check'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          {language === 'or'
            ? 'ଆମର ସାଧାରଣ ପାଣି ନିୟମ ଓ ସ୍ମାର୍ଟ ପୂର୍ବାନୁମାନ କେତେ ସଠିକ୍ ଭାବେ କାମ କରୁଛି ଏଠାରେ ସହଜରେ ଦେଖନ୍ତୁ।'
            : 'See side by side how well our standard crop water guide and smart weather forecast predict village water needs.'}
        </p>
      </div>

      {/* Plain-Language Guide Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-emerald-200/80 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <TrendingDown className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="text-xs">
            <p className="font-bold text-[#0B3B36]">
              {language === 'or' ? 'ସାଧାରଣ ଫରକ' : 'Usual Difference'}
            </p>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              {language === 'or'
                ? 'ଦିନକୁ ପାଣି ହିସାବରେ କେତେ କମ୍ କିମ୍ବା ଅଧିକ ଫରକ ରହେ। କମ୍ ହେଲେ ଭଲ।'
                : 'How close the daily water guess is to real field need. Lower is better.'}
            </p>
          </div>
        </div>
        <div className="bg-white border border-sky-200/80 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="text-xs">
            <p className="font-bold text-[#0B3B36]">
              {language === 'or' ? 'ସଠିକତା ସ୍କୋର' : 'Match Score'}
            </p>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              {language === 'or'
                ? 'ପାଣିପାଗ ବଦଳିଲେ ପୂର୍ବାନୁମାନ କେତେ ଭଲ ଭାବେ ମିଶେ। ୧.୦ ପାଖରେ ହେଲେ ଭଲ।'
                : 'How closely the forecast tracks real weather changes. Closer to 1.0 is better.'}
            </p>
          </div>
        </div>
        <div className="bg-white border border-amber-200/80 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="text-xs">
            <p className="font-bold text-[#0B3B36]">
              {language === 'or' ? 'ସବୁଠୁ ସଠିକ୍ ପଦ୍ଧତି' : 'Most Accurate Guide'}
            </p>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              <strong className="text-[#0B3B36]">{bestModel?.name}</strong> ({language === 'or' ? 'ଫରକ' : 'avg diff'}{' '}
              <span className="font-mono font-semibold text-emerald-800">{bestModel?.mae_m3} m³</span>).
            </p>
          </div>
        </div>
      </div>

      {/* Model Comparison Table */}
      <section className="bg-white border border-emerald-950/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-sky-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0B3B36]">
              {language === 'or' ? 'ପାଣି ପୂର୍ବାନୁମାନ ତୁଳନା' : 'Water Forecast Comparison'}
            </h2>
          </div>
          <span className="text-xs font-mono text-emerald-900 bg-emerald-50 border border-emerald-200/70 px-3 py-1 rounded-lg tabular-nums">
            {data.total_samples} days checked · {data.test_samples}-day check window
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-emerald-950/10 bg-[#F3F7F4] text-emerald-950">
              <tr>
                <th className="py-3 px-3 font-semibold">Forecast Method</th>
                <th className="py-3 px-3 font-semibold text-right">Usual Diff (m³)</th>
                <th className="py-3 px-3 font-semibold text-right">Biggest Miss (m³)</th>
                <th className="py-3 px-3 font-semibold text-right">Match Score</th>
                <th className="py-3 px-3 font-semibold">Simple Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-950/10 text-slate-800">
              {data.models.map((m) => (
                <tr key={m.name} className="hover:bg-emerald-50/35">
                  <td className="py-3 px-3 font-semibold text-[#0B3B36]">{m.name}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-800">
                    {m.mae_m3}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{m.rmse_m3}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-sky-900">
                    {m.r2}
                  </td>
                  <td className="py-3 px-3 text-slate-600">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Holdout Time-Series & Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-sky-200/80 rounded-2xl p-6">
          <h2 className="text-base font-bold text-[#0B3B36] mb-1">
            {language === 'or' ? '୧୫ ଦିନର ପାଣି ପୂର୍ବାନୁମାନ ତୁଳନା' : '15-Day Village Water Forecast Comparison'}
          </h2>
          <p className="text-xs text-slate-600 mb-4">
            Comparing Field Water Need vs Standard Water Guide vs Smart Water Forecast
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.test_series} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date_label" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#334155' }} unit=" m³" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="observed_synthetic_m3"
                  name="Field Water Need (m³)"
                  stroke="#0B3B36"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="rule_baseline_m3"
                  name="Standard Water Guide (m³)"
                  stroke="#94A3B8"
                  strokeDasharray="5 4"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="ml_gbr_m3"
                  name="Smart Water Forecast (m³)"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-emerald-200/80 rounded-2xl p-6">
          <h2 className="text-base font-bold text-[#0B3B36] mb-1">What Drives Water Need Most (%)</h2>
          <p className="text-xs text-slate-600 mb-4">
            Which farm and weather clues had the biggest impact on the forecast
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.feature_importance}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis dataKey="feature" type="category" width={125} tick={{ fontSize: 11, fill: '#0F2421' }} />
                <Tooltip />
                <Bar dataKey="weight_pct" name="Impact (%)" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
