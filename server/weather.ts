import type { WeatherAdvisory } from '../src/shared/types';

interface CacheEntry {
  data: WeatherAdvisory;
  expiresAt: number;
}

const weatherCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes

const ODISHA_COORDS: Record<string, { lat: number; lon: number; label: string }> = {
  cuttack: { lat: 20.4625, lon: 85.883, label: 'Cuttack (Nischintakoili Block), Odisha' },
  puri: { lat: 19.8135, lon: 85.8312, label: 'Puri, Odisha' },
  sambalpur: { lat: 21.4669, lon: 83.9812, label: 'Sambalpur, Odisha' },
  khordha: { lat: 20.1824, lon: 85.6164, label: 'Khordha, Odisha' },
  balasore: { lat: 21.4934, lon: 86.9336, label: 'Balasore, Odisha' },
};

function buildIrrigationAction(rainMm: number, rainProbPct: number): { en: string; or: string } {
  if (rainMm >= 10 || rainProbPct >= 70) {
    return { en: 'Defer / Skip Pump', or: 'ପମ୍ପ ବନ୍ଦ ରଖନ୍ତୁ' };
  }
  if (rainMm >= 3 || rainProbPct >= 45) {
    return { en: 'Reduce Water Share', or: 'କମ୍ ପାଣି ଦିଅନ୍ତୁ' };
  }
  return { en: 'Normal Irrigation', or: 'ସ୍ୱାଭାବିକ ଜଳସେଚନ' };
}

function buildAdvisoryText(expectedRainMm: number, total3DayMm: number): { en: string; or: string } {
  if (expectedRainMm >= 15 || total3DayMm >= 25) {
    return {
      en: `Substantial rainfall (${expectedRainMm.toFixed(1)} mm today, ${total3DayMm.toFixed(1)} mm over 3 days) forecast. Operator review advised: defer non-critical pump slots and verify canal head.`,
      or: `ଆଗାମୀ ୩ ଦିନରେ ଭଲ ବର୍ଷା (ଆଜି ${expectedRainMm.toFixed(1)} ମିମି, ୩ ଦିନରେ ${total3DayMm.toFixed(1)} ମିମି) ସମ୍ଭାବନା। ଅଣ-ଜରୁରୀ ପମ୍ପ ସ୍ଲଟ୍ ସ୍ଥଗିତ ରଖନ୍ତୁ।`,
    };
  }
  if (expectedRainMm >= 4 || total3DayMm >= 10) {
    return {
      en: `Light-to-moderate rain (${total3DayMm.toFixed(1)} mm over 3 days) expected. Credit effective rainfall in crop water estimates and check local gauge before pumping.`,
      or: `ଆଗାମୀ ୩ ଦିନରେ ହାଲୁକାରୁ ମଧ୍ୟମ ବର୍ଷା (${total3DayMm.toFixed(1)} ମିମି) ସମ୍ଭାବନା। ପମ୍ପ ଚଳାଇବା ପୂର୍ବରୁ ସ୍ଥାନୀୟ ବର୍ଷା ଯାଞ୍ଚ କରନ୍ତୁ।`,
    };
  }
  return {
    en: `Mostly dry 3-day outlook (${total3DayMm.toFixed(1)} mm total rain). High crop water loss — prioritize flowering and sandy-loam fields within daily canal budget.`,
    or: `ଆଗାମୀ ୩ ଦିନ ମୁଖ୍ୟତଃ ଶୁଖିଲା ପାଗ (ମୋଟ ${total3DayMm.toFixed(1)} ମିମି ବର୍ଷା)। ଫୁଲ ଅବସ୍ଥା ଓ ବାଲିଆ ମାଟି ଜମିକୁ ଅଗ୍ରାଧିକାର ଦିଅନ୍ତୁ।`,
  };
}

function addDaysIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function buildFallbackAdvisory(locationKey: string): WeatherAdvisory {
  const loc = ODISHA_COORDS[locationKey] || ODISHA_COORDS.cuttack;
  const expectedRain = locationKey === 'puri' || locationKey === 'balasore' ? 6.4 : 2.5;
  const effectiveRain = Number((expectedRain * 0.8).toFixed(1));

  const fallbackDays = [
    {
      day: 'Today',
      date_iso: addDaysIso(0),
      rain_mm: expectedRain,
      rain_probability_pct: expectedRain > 5 ? 55 : 25,
      eto_mm: 4.8,
      temp_max_c: 30,
      condition_en: expectedRain > 5 ? 'Light showers' : 'Partly cloudy',
      condition_or: expectedRain > 5 ? 'ହାଲୁକା ବର୍ଷା' : 'ଆଂଶିକ ମେଘୁଆ',
    },
    {
      day: 'Tomorrow',
      date_iso: addDaysIso(1),
      rain_mm: 8.5,
      rain_probability_pct: 65,
      eto_mm: 4.2,
      temp_max_c: 28,
      condition_en: 'Scattered showers',
      condition_or: 'ବିକ୍ଷିପ୍ତ ବର୍ଷା',
    },
    {
      day: 'Day 3',
      date_iso: addDaysIso(2),
      rain_mm: 1.0,
      rain_probability_pct: 15,
      eto_mm: 5.1,
      temp_max_c: 31,
      condition_en: 'Clear & warm',
      condition_or: 'ସଫା ଓ ଉଷ୍ମ',
    },
  ].map((item) => {
    const action = buildIrrigationAction(item.rain_mm, item.rain_probability_pct);
    return {
      ...item,
      irrigation_action_en: action.en,
      irrigation_action_or: action.or,
    };
  });

  const total3Day = Number(fallbackDays.reduce((s, d) => s + d.rain_mm, 0).toFixed(1));
  const adv = buildAdvisoryText(expectedRain, total3Day);

  return {
    location: loc.label,
    source: 'Cached Odisha Profile (Offline Fallback)',
    fetched_at: new Date().toISOString(),
    is_advisory: true,
    is_live: false,
    temperature_c: 29.4,
    humidity_pct: 68,
    eto_mm_day: 4.8,
    expected_rain_24h_mm: expectedRain,
    effective_rainfall_mm: effectiveRain,
    rain_probability_pct: fallbackDays[0].rain_probability_pct,
    precipitation_3day_total_mm: total3Day,
    advisory_en: adv.en,
    advisory_or: adv.or,
    daily_forecast: fallbackDays,
  };
}

export async function getWeatherAdvisory(
  rawLocation?: string,
  forceRefresh = false,
): Promise<WeatherAdvisory> {
  const key = (rawLocation || 'cuttack').toLowerCase().trim();
  const safeKey = ODISHA_COORDS[key] ? key : 'cuttack';
  const cached = weatherCache.get(safeKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const loc = ODISHA_COORDS[safeKey];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&daily=temperature_2m_max,precipitation_sum,et0_fao_evapotranspiration,precipitation_probability_max&current=temperature_2m,relative_humidity_2m&timezone=Asia%2FKolkata&forecast_days=3`;
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) {
      throw new Error(`Weather API status ${resp.status}`);
    }
    const json = (await resp.json()) as {
      current?: { temperature_2m?: number; relative_humidity_2m?: number };
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        precipitation_sum?: number[];
        et0_fao_evapotranspiration?: number[];
        precipitation_probability_max?: number[];
      };
    };

    const dayLabels = ['Today', 'Tomorrow', 'Day 3'];
    const daily_forecast = (json.daily?.time ?? []).slice(0, 3).map((isoDate, i) => {
      const rainMm = Number((json.daily?.precipitation_sum?.[i] ?? 0).toFixed(1));
      const rainProb = Math.round(json.daily?.precipitation_probability_max?.[i] ?? (rainMm >= 2 ? 55 : 15));
      const action = buildIrrigationAction(rainMm, rainProb);
      return {
        day: dayLabels[i] || `Day ${i + 1}`,
        date_iso: isoDate,
        rain_mm: rainMm,
        rain_probability_pct: rainProb,
        eto_mm: Number((json.daily?.et0_fao_evapotranspiration?.[i] ?? 4.8).toFixed(2)),
        temp_max_c: Math.round(json.daily?.temperature_2m_max?.[i] ?? 30),
        condition_en: rainMm >= 10 ? 'Rain likely' : rainMm >= 2 ? 'Light showers' : 'Dry & clear',
        condition_or: rainMm >= 10 ? 'ବର୍ଷା ସମ୍ଭାବନା' : rainMm >= 2 ? 'ହାଲୁକା ବର୍ଷା' : 'ଶୁଖିଲା ଓ ସଫା',
        irrigation_action_en: action.en,
        irrigation_action_or: action.or,
      };
    });

    const finalDays =
      daily_forecast.length > 0 ? daily_forecast : buildFallbackAdvisory(safeKey).daily_forecast;
    const rain0 = finalDays[0].rain_mm;
    const eto0 = finalDays[0].eto_mm;
    const effRain = Number((rain0 * 0.8).toFixed(1));
    const total3Day = Number(finalDays.reduce((s, d) => s + d.rain_mm, 0).toFixed(1));
    const adv = buildAdvisoryText(rain0, total3Day);

    const data: WeatherAdvisory = {
      location: loc.label,
      source: 'Open-Meteo Live Forecast',
      fetched_at: new Date().toISOString(),
      is_advisory: true,
      is_live: true,
      temperature_c: Number((json.current?.temperature_2m ?? 29.4).toFixed(1)),
      humidity_pct: Math.round(json.current?.relative_humidity_2m ?? 68),
      eto_mm_day: eto0,
      expected_rain_24h_mm: rain0,
      effective_rainfall_mm: effRain,
      rain_probability_pct: finalDays[0].rain_probability_pct ?? 20,
      precipitation_3day_total_mm: total3Day,
      advisory_en: adv.en,
      advisory_or: adv.or,
      daily_forecast: finalDays,
    };

    weatherCache.set(safeKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
    return data;
  } catch {
    const fallback = buildFallbackAdvisory(safeKey);
    weatherCache.set(safeKey, { data: fallback, expiresAt: Date.now() + CACHE_TTL_MS });
    return fallback;
  }
}
