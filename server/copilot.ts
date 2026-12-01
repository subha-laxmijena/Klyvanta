import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { db } from './db';
import { getWeatherAdvisory } from './weather';
import { stripMarkdownToPlainText } from '../src/shared/plainLanguage';
import type { AuthUser, Language } from '../src/shared/types';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('AI Helper is not connected yet. Please check GEMINI_API_KEY in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface PermittedContext {
  scopeSummary: string;
  citations: string[];
  dataJson: Record<string, unknown>;
}

/** Retrieve strictly role-filtered records so the helper never leaks unauthorized farmer data */
async function buildRoleFilteredContext(user: AuthUser): Promise<PermittedContext> {
  const weather = await getWeatherAdvisory('cuttack');
  const scheme = db.prepare('SELECT * FROM schemes LIMIT 1').get() as Record<string, unknown> | undefined;
  const pump = db.prepare('SELECT * FROM pumps LIMIT 1').get() as Record<string, unknown> | undefined;
  const latestSchedule = db
    .prepare('SELECT * FROM schedules ORDER BY id DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;

  const citations: string[] = [];
  if (scheme) citations.push(`Mahanadi Village Project`);
  citations.push(`Weather Update (${weather.fetched_at.slice(0, 10)})`);

  if (user.role === 'farmer') {
    const farmer = db
      .prepare('SELECT * FROM farmers WHERE user_id = ?')
      .get(user.id) as Record<string, unknown> | undefined;
    if (!farmer) {
      return {
        scopeSummary: 'Showing only your own farm details.',
        citations,
        dataJson: { scheme, weather },
      };
    }

    const fields = db.prepare('SELECT * FROM fields_crops WHERE farmer_id = ?').all(farmer.id);
    const requests = db
      .prepare('SELECT * FROM requests WHERE farmer_id = ? ORDER BY id DESC LIMIT 10')
      .all(farmer.id);
    const slots = db
      .prepare(
        `SELECT ss.start_at, ss.end_at, ss.runtime_hours, ss.allocated_m3, ss.requested_m3, ss.priority_rank, ss.fairness_reason_en, ss.fairness_reason_or, ss.status,
                r.actual_runtime_min, r.actual_volume_m3, r.kwh as actual_kwh, r.exception_flag, r.operator_note
         FROM schedule_slots ss
         LEFT JOIN readings r ON r.slot_id = ss.id
         WHERE ss.farmer_id = ?
         ORDER BY ss.id DESC LIMIT 5`,
      )
      .all(farmer.id);
    const notices = db
      .prepare('SELECT title_en, title_or, body_en, body_or, severity FROM notices WHERE target_farmer_id IS NULL OR target_farmer_id = ? ORDER BY id DESC LIMIT 5')
      .all(farmer.id);

    citations.push(`Your Farm (${farmer.farmer_code})`);
    if (latestSchedule) citations.push(`Today's Pump Schedule (${latestSchedule.date})`);

    return {
      scopeSummary: 'Showing only your own farm, pump turn, and village notices.',
      citations,
      dataJson: {
        village_project: {
          name: scheme?.name,
          district: scheme?.district,
          pump_hours: `${scheme?.operating_window_start} to ${scheme?.operating_window_end}`,
          water_available_today_m3: scheme?.available_volume_m3,
        },
        farmer: { name: user.name, id: farmer.farmer_code, zone: farmer.zone },
        my_fields: fields,
        my_requests: requests,
        my_pump_turns: slots,
        village_notices: notices,
        weather: {
          location: weather.location,
          rain_expected_today_mm: weather.expected_rain_24h_mm,
          summary: weather.advisory_en,
        },
      },
    };
  }

  // Operator & Officer receive village pump schedule, readings, and recent logs
  const slots = latestSchedule
    ? db
        .prepare(
          `SELECT ss.priority_rank, ss.start_at, ss.end_at, ss.allocated_m3, ss.requested_m3, ss.runtime_hours, ss.planned_kwh, ss.fairness_reason_en, ss.status,
                  f.farmer_code, u.name as farmer_name, f.zone,
                  r.actual_runtime_min, r.actual_volume_m3, r.kwh as actual_kwh, r.variance_pct, r.exception_flag, r.exception_reason, r.operator_note
           FROM schedule_slots ss
           JOIN farmers f ON f.id = ss.farmer_id
           JOIN users u ON u.id = f.user_id
           LEFT JOIN readings r ON r.slot_id = ss.id
           WHERE ss.schedule_id = ?
           ORDER BY ss.priority_rank ASC`,
        )
        .all(latestSchedule.id)
    : [];

  if (latestSchedule) citations.push(`Today's Pump Schedule (${latestSchedule.date})`);

  return {
    scopeSummary:
      user.role === 'operator'
        ? 'Showing Mahanadi Village Project pump turns, water delivery, and power records.'
        : 'Showing Mahanadi Village Project water reports and delivery status.',
    citations,
    dataJson: {
      village_project: {
        name: scheme?.name,
        district: scheme?.district,
        village: scheme?.village,
        water_available_today_m3: scheme?.available_volume_m3,
        pump_hours: `${scheme?.operating_window_start} to ${scheme?.operating_window_end}`,
      },
      pump: pump
        ? {
            name: pump.name,
            water_speed_m3_per_hour: pump.rated_flow_m3_h,
            motor_power_kw: pump.motor_power_kw,
            max_hours_per_day: pump.max_hours_day,
          }
        : null,
      todays_pump_turns: slots,
      weather: {
        location: weather.location,
        rain_expected_today_mm: weather.expected_rain_24h_mm,
        summary: weather.advisory_en,
      },
    },
  };
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand') ||
    msg.includes('timeout') ||
    msg.includes('ECONNRESET')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry(
  ai: GoogleGenAI,
  prompt: string,
  systemInstruction: string,
): Promise<string> {
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 400 },
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 900 },
  ];

  let lastErr: unknown = null;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
        },
      });
      const text = (response.text ?? '').trim();
      if (text) return text;
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }

  throw lastErr ?? new Error('Helper is busy right now. Please try again in a few seconds.');
}

export async function answerCopilotQuery(params: {
  user: AuthUser;
  question: string;
  language: Language;
}): Promise<{ answer: string; citations: string[]; scope_note: string }> {
  const context = await buildRoleFilteredContext(params.user);
  const ai = createGeminiClient();

  const langDirective =
    params.language === 'or'
      ? 'Write the full answer in very simple, friendly everyday Odia (ଓଡ଼ିଆ) that any village farmer can easily understand and listen to.'
      : 'Write the full answer in very simple, friendly everyday English that any village farmer or helper can easily understand and listen to.';

  const systemInstruction = `You are the friendly KRUSHJAL Village Helper for the Mahanadi Village Project in Odisha.

STRICT WRITING STYLE RULES:
1. ${langDirective}
2. NEVER use stars (* or **), hashtags (#), backticks, or markdown symbols anywhere in your answer. Write clean plain sentences or simple numbered steps like "1." and "2.".
3. NEVER use complicated technical jargon, long codes, or math equations (do NOT write ETc, ETo, Kc, FAO-56, GBR, SCADA, formulas, or long record codes). Use simple everyday words like "water needed", "pump time", "electricity units", and farmer names.
4. Keep every answer short, warm, clear, and easy to understand (under 110 words).
5. Answer using the village data provided below. If asked how to operate pump timings, give clear simple steps (open the valve 5 minutes before the turn, run the pump for the scheduled time, watch motor heat, and close when done).
6. If asked to physically turn the pump ON or OFF directly, politely say that you only guide and remind people — the village pump operator always switches the pump safely by hand.
7. Respect privacy: if the user is a Farmer, talk only about their own farm and turn.`;

  const prompt = `Village Data:
${JSON.stringify(context.dataJson)}

Question from ${params.user.name} (${params.user.role}):
${params.question}`;

  const rawAnswer = await generateWithRetry(ai, prompt, systemInstruction);
  const cleanAnswer = stripMarkdownToPlainText(rawAnswer);

  if (!cleanAnswer) {
    throw new Error('Could not prepare an answer right now. Please ask again.');
  }

  return {
    answer: cleanAnswer,
    citations: context.citations,
    scope_note: context.scopeSummary,
  };
}
