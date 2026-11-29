import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { db } from './db';
import { getWeatherAdvisory } from './weather';
import type { AuthUser, Language } from '../src/shared/types';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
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

/** Retrieve strictly role-filtered records so the copilot never leaks unauthorized farmer data */
async function buildRoleFilteredContext(user: AuthUser): Promise<PermittedContext> {
  const weather = await getWeatherAdvisory('cuttack');
  const scheme = db.prepare('SELECT * FROM schemes LIMIT 1').get() as Record<string, unknown> | undefined;
  const pump = db.prepare('SELECT * FROM pumps LIMIT 1').get() as Record<string, unknown> | undefined;
  const latestSchedule = db
    .prepare('SELECT * FROM schedules ORDER BY id DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;

  const citations: string[] = [];
  if (scheme) citations.push(`Scheme #${scheme.id} (${scheme.name})`);
  citations.push(`Weather Advisory (${weather.fetched_at.slice(0, 10)})`);

  if (user.role === 'farmer') {
    const farmer = db
      .prepare('SELECT * FROM farmers WHERE user_id = ?')
      .get(user.id) as Record<string, unknown> | undefined;
    if (!farmer) {
      return {
        scopeSummary: 'Farmer account with no linked field records.',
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
        `SELECT ss.*, r.actual_runtime_min, r.actual_volume_m3, r.kwh as actual_kwh, r.variance_pct, r.exception_flag, r.operator_note
         FROM schedule_slots ss
         LEFT JOIN readings r ON r.slot_id = ss.id
         WHERE ss.farmer_id = ?
         ORDER BY ss.id DESC LIMIT 5`,
      )
      .all(farmer.id);
    const notices = db
      .prepare('SELECT * FROM notices WHERE target_farmer_id IS NULL OR target_farmer_id = ? ORDER BY id DESC LIMIT 5')
      .all(farmer.id);

    citations.push(`Farmer ${farmer.farmer_code}`);
    if (latestSchedule) citations.push(`Schedule #${latestSchedule.id} (${latestSchedule.date})`);

    return {
      scopeSummary: `Role: Farmer (${farmer.farmer_code}). Access strictly restricted to own profile, fields, requests, slots, and public scheme notices.`,
      citations,
      dataJson: {
        scheme: {
          name: scheme?.name,
          district: scheme?.district,
          operating_window: `${scheme?.operating_window_start}–${scheme?.operating_window_end}`,
          available_volume_m3: scheme?.available_volume_m3,
        },
        farmer_profile: farmer,
        own_fields: fields,
        own_requests: requests,
        own_schedule_slots: slots,
        notices,
        weather_advisory: {
          location: weather.location,
          eto_mm_day: weather.eto_mm_day,
          expected_rain_24h_mm: weather.expected_rain_24h_mm,
          advisory_en: weather.advisory_en,
        },
      },
    };
  }

  // Operator & Scheme Viewer receive aggregated scheme records, slots, readings, and recent audit events
  const slots = latestSchedule
    ? db
        .prepare(
          `SELECT ss.id as slot_id, ss.priority_rank, ss.priority_score, ss.start_at, ss.end_at, ss.allocated_m3, ss.requested_m3, ss.runtime_hours, ss.planned_kwh, ss.fairness_reason_en, ss.override_reason, ss.status,
                  f.farmer_code, u.name as farmer_name, f.zone,
                  r.actual_runtime_min, r.actual_volume_m3, r.kwh as actual_kwh, r.source as reading_source, r.variance_m3, r.variance_pct, r.exception_flag, r.exception_reason, r.operator_note, r.recorded_at
           FROM schedule_slots ss
           JOIN farmers f ON f.id = ss.farmer_id
           JOIN users u ON u.id = f.user_id
           LEFT JOIN readings r ON r.slot_id = ss.id
           WHERE ss.schedule_id = ?
           ORDER BY ss.priority_rank ASC`,
        )
        .all(latestSchedule.id)
    : [];

  const auditEvents = db
    .prepare('SELECT id, actor_name, actor_role, entity_type, entity_id, action, reason, timestamp FROM audit_events ORDER BY id DESC LIMIT 12')
    .all();

  if (latestSchedule) citations.push(`Schedule #${latestSchedule.id} (${latestSchedule.date})`);
  citations.push(`Audit Ledger (${auditEvents.length} recent events)`);

  return {
    scopeSummary:
      user.role === 'operator'
        ? 'Role: Operator / Pani Panchayat Admin. Authorized to view scheme configuration, all farmer allocations, pump readings, and audit history.'
        : 'Role: Scheme / Department Viewer (read-only). Authorized to view aggregated scheme performance, allocations, exceptions, and audit summaries.',
    citations,
    dataJson: {
      scheme,
      pump,
      latest_schedule: latestSchedule,
      schedule_slots_and_readings: slots,
      recent_audit_events: auditEvents,
      weather_advisory: {
        location: weather.location,
        source: weather.source,
        fetched_at: weather.fetched_at,
        eto_mm_day: weather.eto_mm_day,
        expected_rain_24h_mm: weather.expected_rain_24h_mm,
        effective_rainfall_mm: weather.effective_rainfall_mm,
      },
    },
  };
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
      ? 'Respond clearly in natural Odia (ଓଡ଼ିଆ) script. You may keep technical units (m³, kWh, mm/day, Slot #ID, FRM-101) readable alongside Odia prose.'
      : 'Respond clearly and concisely in English.';

  const systemInstruction = `You are the Klyvanta Bilingual AI Copilot for Odisha's Community Lift-Irrigation Schemes (Pani Panchayats).

STRICT SAFETY & GOVERNANCE RULES:
1. ${langDirective}
2. Answer ONLY from the authorized JSON records provided below and standard FAO-56 irrigation formulas (ETc = ETo × Kc; Net Depth = max(0, ETc × days + paddy percolation − effective rain − usable soil water); Runtime = Volume ÷ Flow; Energy = Input kW × Hours).
3. ALWAYS cite the specific record IDs and dates used (e.g., Schedule #1, Slot #2, FRM-101, Audit Event #3, Weather Advisory date).
4. NEVER fabricate measurements or claim sample/simulated values are measured Odisha government SCADA data. Clearly mention when readings are simulated or rough estimates.
5. NEVER issue or claim to execute pump switching/control commands. If asked to start/stop/override a pump directly, politely refuse and state that Klyvanta is a decision-support copilot only — pump operation requires operator authorization and hardware interlocks.
6. Respect role privacy strictly: if the user is a Farmer, never mention or guess other farmers' records (you only have their own data anyway).
7. Keep answers structured, concise (under 180 words), and practical.`;

  const prompt = `Authorized Context (${context.scopeSummary}):
${JSON.stringify(context.dataJson, null, 2)}

User Question:
${params.question}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const answer = (response.text ?? '').trim();
  if (!answer) {
    throw new Error('Copilot returned an empty response.');
  }

  return {
    answer,
    citations: context.citations,
    scope_note: context.scopeSummary,
  };
}
