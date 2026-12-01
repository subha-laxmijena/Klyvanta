import React, { useEffect, useState } from 'react';
import { CloudDrizzle, CloudRain, Droplets, RefreshCw, Sun, Umbrella } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import type { Language, WeatherAdvisory } from '../shared/types';

interface WeatherForecastWidgetProps {
  initialWeather: WeatherAdvisory | null;
  language: Language;
}

const ODISHA_DISTRICTS = [
  { key: 'cuttack', label: 'Cuttack' },
  { key: 'puri', label: 'Puri' },
  { key: 'sambalpur', label: 'Sambalpur' },
  { key: 'khordha', label: 'Khordha' },
  { key: 'balasore', label: 'Balasore' },
];

function formatShortDate(dateIso?: string): string {
  if (!dateIso) return '';
  const d = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function WeatherForecastWidget({ initialWeather, language }: WeatherForecastWidgetProps) {
  const t = TRANSLATIONS[language];
  const [district, setDistrict] = useState('cuttack');
  const [weather, setWeather] = useState<WeatherAdvisory | null>(initialWeather);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (initialWeather && !weather) {
      setWeather(initialWeather);
    }
  }, [initialWeather, weather]);

  const fetchForecast = async (loc: string, forceRefresh = false) => {
    setRefreshing(true);
    setFetchError(null);
    try {
      const fresh = await api.getWeather(loc, forceRefresh);
      setWeather(fresh);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Unable to refresh weather');
    } finally {
      setRefreshing(false);
    }
  };

  // Real-time auto-refresh every 5 minutes while dashboard is open
  useEffect(() => {
    const id = window.setInterval(() => {
      fetchForecast(district, true);
    }, 1000 * 60 * 5);
    return () => window.clearInterval(id);
  }, [district]);

  const handleDistrictChange = (loc: string) => {
    setDistrict(loc);
    fetchForecast(loc, false);
  };

  const upcoming3Days = (weather?.daily_forecast ?? []).slice(0, 3);
  const total3DayRain =
    weather?.precipitation_3day_total_mm ??
    Number(upcoming3Days.reduce((sum, d) => sum + d.rain_mm, 0).toFixed(1));
  const maxDayRain = Math.max(10, ...upcoming3Days.map((d) => d.rain_mm));

  return (
    <section
      aria-label="Real-time 3-day precipitation forecast"
      className="bg-gradient-to-b from-sky-50/90 to-white border border-sky-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        {/* Header with District Switcher + Real-Time Refresh */}
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                {total3DayRain >= 4 ? (
                  <CloudRain className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-sky-950 leading-snug">
                  {language === 'or' ? '୩-ଦିନିଆ ବର୍ଷା ପୂର୍ବାନୁମାନ' : '3-Day Rain & Irrigation Forecast'}
                </h2>
                <p className="text-[11px] text-sky-900/75 mt-0.5">
                  {weather
                    ? `${weather.is_live ? 'Live Open-Meteo' : 'Cached Advisory'} · Updated ${new Date(
                        weather.fetched_at,
                      ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : t.dashboard.weatherAdvisory}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 no-print">
            <select
              aria-label="Select Odisha district"
              value={district}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="flex-1 text-xs font-semibold border border-sky-300 rounded-lg px-2.5 py-1.5 bg-white text-sky-950 cursor-pointer"
            >
              {ODISHA_DISTRICTS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}, Odisha
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => fetchForecast(district, true)}
              disabled={refreshing}
              aria-label="Refresh real-time precipitation forecast"
              className="px-2.5 py-1.5 rounded-lg bg-white border border-sky-300 text-xs font-semibold text-sky-800 hover:bg-sky-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{language === 'or' ? 'ରିଫ୍ରେଶ୍' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {fetchError && (
          <p className="mt-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
            {fetchError}
          </p>
        )}

        {weather && (
          <>
            {/* Current Conditions & 3-Day Rain Summary Strip */}
            <div className="mt-4 grid grid-cols-3 gap-2 py-2.5 px-2 bg-white border border-sky-100 rounded-xl text-center">
              <div>
                <p className="text-[11px] text-slate-500">
                  {language === 'or' ? 'ତାପମାତ୍ରା' : 'Now · Air'}
                </p>
                <p className="text-sm font-bold font-mono tabular-nums text-[#0B3B36] whitespace-nowrap mt-0.5">
                  {weather.temperature_c}°C{' '}
                  <span className="text-[10px] font-normal text-slate-500">{weather.humidity_pct}%</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">
                  {language === 'or' ? 'ଖରା ଶୁଷ୍କତା' : 'Sun ETo'}
                </p>
                <p className="text-sm font-bold font-mono tabular-nums text-amber-700 whitespace-nowrap mt-0.5">
                  {weather.eto_mm_day} <span className="text-[10px] font-normal text-slate-500">mm/d</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">
                  {language === 'or' ? '୩-ଦିନ ବର୍ଷା' : '3-Day Rain'}
                </p>
                <p className="text-sm font-bold font-mono tabular-nums text-sky-700 whitespace-nowrap mt-0.5">
                  {total3DayRain} <span className="text-[10px] font-normal text-slate-500">mm</span>
                </p>
              </div>
            </div>

            {/* Upcoming 3-Day Precipitation Forecast Breakdown */}
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-sky-900">
                <span className="inline-flex items-center gap-1">
                  <Umbrella className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                  <span>{language === 'or' ? 'ଆଗାମୀ ୩ ଦିନର ବର୍ଷା ଓ ଜଳସେଚନ ସୂଚନା' : 'Upcoming 3-Day Precipitation'}</span>
                </span>
                <span className="text-slate-500 font-normal">mm · % chance</span>
              </div>

              {upcoming3Days.map((d) => {
                const prob = d.rain_probability_pct ?? (d.rain_mm >= 2 ? 50 : 15);
                const barWidth = Math.min(100, Math.max(d.rain_mm > 0 ? 10 : 4, Math.round((d.rain_mm / maxDayRain) * 100)));
                const isHeavy = d.rain_mm >= 10 || prob >= 70;
                const isModerate = !isHeavy && (d.rain_mm >= 3 || prob >= 45);
                const DayIcon = isHeavy ? CloudRain : isModerate ? CloudDrizzle : Sun;
                const actionColor = isHeavy
                  ? 'text-sky-800'
                  : isModerate
                    ? 'text-amber-800'
                    : 'text-emerald-800';
                const shortDate = formatShortDate(d.date_iso);

                return (
                  <div
                    key={d.day}
                    className="p-3 rounded-xl bg-white border border-sky-100 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <DayIcon
                          className={`w-4 h-4 shrink-0 ${
                            isHeavy ? 'text-sky-700' : isModerate ? 'text-sky-600' : 'text-amber-500'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="font-bold text-slate-900">{d.day}</span>
                        {shortDate && <span className="text-slate-400 text-[11px]">{shortDate}</span>}
                      </div>
                      <div className="font-mono tabular-nums text-xs font-bold text-sky-900 whitespace-nowrap">
                        {d.rain_mm.toFixed(1)} mm{' '}
                        <span className="text-slate-500 font-medium">· {prob}%</span>
                      </div>
                    </div>

                    {/* Visual Precipitation Bar */}
                    <div className="h-2 w-full bg-sky-100/80 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${barWidth}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          isHeavy ? 'bg-sky-600' : isModerate ? 'bg-sky-400' : 'bg-amber-300'
                        }`}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={`font-semibold ${actionColor}`}>
                        {language === 'or'
                          ? d.irrigation_action_or || d.condition_or
                          : d.irrigation_action_en || d.condition_en}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {d.temp_max_c}°C · ETo {d.eto_mm}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bilingual Planning Advisory */}
            <div className="mt-3.5 p-3 rounded-xl bg-sky-50/80 border border-sky-200/70 flex items-start gap-2 text-xs text-sky-950">
              <Droplets className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                {language === 'or' ? weather.advisory_or : weather.advisory_en}
              </p>
            </div>
          </>
        )}
      </div>

      <p className="mt-3.5 pt-2.5 border-t border-sky-100 text-[11px] text-slate-500">
        {weather?.location} · Forecast guide only; always verify local sky and rain gauge.
      </p>
    </section>
  );
}
