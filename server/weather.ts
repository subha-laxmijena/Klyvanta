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

function buildAdvisoryText(expectedRainMm: number): { en: string; or: string } {
  if (expectedRainMm >= 15) {
    return {
      en: `Substantial rainfall (${expectedRainMm.toFixed(1)} mm) forecast in 24h. Operator review advised: defer non-critical pump slots and verify canal head.`,
      or: `ଆଗାମୀ ୨୪ ଘଣ୍ଟାରେ ଭଲ ବର୍ଷା (${expectedRainMm.toFixed(1)} ମିମି) ସମ୍ଭାବନା। ଅପରେଟର ସମୀକ୍ଷା ପରାମର୍ଶ: ଅଣ-ଜରୁରୀ ପମ୍ପ ସ୍ଲଟ୍ ସ୍ଥଗିତ ରଖନ୍ତୁ।`,
    };
  }
  if (expectedRainMm >= 4) {
    return {
      en: `Light-to-moderate rainfall (${expectedRainMm.toFixed(1)} mm) forecast. Effective rainfall is credited in FAO-56 baseline estimates; verify local gauge before pumping.`,
      or: `ହାଲୁକାରୁ ମଧ୍ୟମ ବର୍ଷା (${expectedRainMm.toFixed(1)} ମିମି) ସମ୍ଭାବନା। FAO-56 ଗଣନାରେ ପ୍ରଭାବୀ ବର୍ଷା କଟାଯାଇଛି; ପମ୍ପ ଚଳାଇବା ପୂର୍ବରୁ ସ୍ଥାନୀୟ ବର୍ଷା ଯାଞ୍ଚ କରନ୍ତୁ।`,
    };
  }
  return {
    en: `Mostly dry conditions (${expectedRainMm.toFixed(1)} mm rain expected). High crop evapotranspiration — prioritize flowering and sandy-loam fields within daily water budget.`,
    or: `ମୁଖ୍ୟତଃ ଶୁଖିଲା ପାଗ (${expectedRainMm.toFixed(1)} ମିମି ବର୍ଷା ସମ୍ଭାବନା)। ଅଧିକ ବାଷ୍ପୀଭବନ ହେତୁ ଫୁଲ ଅବସ୍ଥା ଓ ବାଲିଆ ମାଟି ଜମିକୁ ଅଗ୍ରାଧିକାର ଦିଅନ୍ତୁ।`,
  };
}

function buildFallbackAdvisory(locationKey: string): WeatherAdvisory {
  const loc = ODISHA_COORDS[locationKey] || ODISHA_COORDS.cuttack;
  const expectedRain = locationKey === 'puri' || locationKey === 'balasore' ? 6.4 : 2.5;
  const effectiveRain = Number((expectedRain * 0.8).toFixed(1));
  const adv = buildAdvisoryText(expectedRain);

  return {
    location: loc.label,
    source: 'Server-side Cached Advisory Adapter (Sample Odisha Post-Monsoon Profile)',
    fetched_at: new Date().toISOString(),
    is_advisory: true,
    temperature_c: 29.4,
    humidity_pct: 68,
    eto_mm_day: 4.8,
    expected_rain_24h_mm: expectedRain,
    effective_rainfall_mm: effectiveRain,
    rain_probability_pct: expectedRain > 5 ? 55 : 25,
    advisory_en: adv.en,
    advisory_or: adv.or,
    daily_forecast: [
      {
        day: 'Today',
        rain_mm: expectedRain,
        eto_mm: 4.8,
        temp_max_c: 30,
        condition_en: 'Partly cloudy',
        condition_or: 'ଆଂଶିକ ମେଘୁଆ',
      },
      {
        day: 'Tomorrow',
        rain_mm: 8.5,
        eto_mm: 4.2,
        temp_max_c: 28,
        condition_en: 'Scattered showers',
        condition_or: 'ବିକ୍ଷିପ୍ତ ବର୍ଷା',
      },
      {
        day: 'Day 3',
        rain_mm: 1.0,
        eto_mm: 5.1,
        temp_max_c: 31,
        condition_en: 'Clear & warm',
        condition_or: 'ସଫା ଓ ଉଷ୍ମ',
      },
      {
        day: 'Day 4',
        rain_mm: 0.0,
        eto_mm: 5.3,
        temp_max_c: 31,
        condition_en: 'Sunny',
        condition_or: 'ଖରାଟିଆ',
      },
    ],
  };
}

export async function getWeatherAdvisory(rawLocation?: string): Promise<WeatherAdvisory> {
  const key = (rawLocation || 'cuttack').toLowerCase().trim();
  const safeKey = ODISHA_COORDS[key] ? key : 'cuttack';
  const cached = weatherCache.get(safeKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const loc = ODISHA_COORDS[safeKey];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&daily=temperature_2m_max,precipitation_sum,et0_fao_evapotranspiration,precipitation_probability_max&current=temperature_2m,relative_humidity_2m&timezone=Asia%2FKolkata&forecast_days=4`;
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

    const rain0 = Number((json.daily?.precipitation_sum?.[0] ?? 2.0).toFixed(1));
    const eto0 = Number((json.daily?.et0_fao_evapotranspiration?.[0] ?? 4.8).toFixed(2));
    const effRain = Number((rain0 * 0.8).toFixed(1));
    const adv = buildAdvisoryText(rain0);

    const days = ['Today', 'Tomorrow', 'Day 3', 'Day 4'];
    const daily_forecast = (json.daily?.time ?? []).slice(0, 4).map((_, i) => {
      const r = Number((json.daily?.precipitation_sum?.[i] ?? 0).toFixed(1));
      return {
        day: days[i] || `Day ${i + 1}`,
        rain_mm: r,
        eto_mm: Number((json.daily?.et0_fao_evapotranspiration?.[i] ?? 4.8).toFixed(2)),
        temp_max_c: Math.round(json.daily?.temperature_2m_max?.[i] ?? 30),
        condition_en: r >= 10 ? 'Rain likely' : r >= 2 ? 'Light showers' : 'Dry & clear',
        condition_or: r >= 10 ? 'ବର୍ଷା ସମ୍ଭାବନା' : r >= 2 ? 'ହାଲୁକା ବର୍ଷା' : 'ଶୁଖିଲା ଓ ସଫା',
      };
    });

    const data: WeatherAdvisory = {
      location: loc.label,
      source: 'Open-Meteo Advisory Forecast (cached server-side)',
      fetched_at: new Date().toISOString(),
      is_advisory: true,
      temperature_c: Number((json.current?.temperature_2m ?? 29.4).toFixed(1)),
      humidity_pct: Math.round(json.current?.relative_humidity_2m ?? 68),
      eto_mm_day: eto0,
      expected_rain_24h_mm: rain0,
      effective_rainfall_mm: effRain,
      rain_probability_pct: Math.round(json.daily?.precipitation_probability_max?.[0] ?? 25),
      advisory_en: adv.en,
      advisory_or: adv.or,
      daily_forecast: daily_forecast.length > 0 ? daily_forecast : buildFallbackAdvisory(safeKey).daily_forecast,
    };

    weatherCache.set(safeKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
    return data;
  } catch {
    const fallback = buildFallbackAdvisory(safeKey);
    weatherCache.set(safeKey, { data: fallback, expiresAt: Date.now() + CACHE_TTL_MS });
    return fallback;
  }
}
