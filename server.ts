import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase, appendAuditEvent } from './server/db';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  requireAuth,
  requireRole,
  type AuthedRequest,
} from './server/auth';
import { getWeatherAdvisory } from './server/weather';
import { answerCopilotQuery } from './server/copilot';
import {
  estimateCropWaterDemand,
  generateFairSchedule,
  calculatePumpRuntime,
  calculateEnergyEstimate,
  evaluateReadingVariance,
  computeSchemeKpis,
  scoreRequestPriority,
  runSyntheticMlEvaluation,
  evaluatePumpSafetySimulation,
  getWeeklyTimerVsKlyvantaAudit,
} from './src/shared/irrigationEngine';
import { validateRegistrationInput } from './src/shared/authValidation';
import type {
  AuthUser,
  CropStage,
  CropType,
  Language,
  ReadingSource,
  ScheduleRecord,
  ScheduleSlotRecord,
  SoilType,
  UserRole,
} from './src/shared/types';

initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

function buildAuthUser(row: {
  id: number;
  name: string;
  contact: string;
  role: UserRole;
  preferred_language: Language;
}): AuthUser {
  let farmer_id: number | null = null;
  let farmer_code: string | null = null;
  if (row.role === 'farmer') {
    const f = db
      .prepare('SELECT id, farmer_code FROM farmers WHERE user_id = ?')
      .get(row.id) as { id: number; farmer_code: string } | undefined;
    if (f) {
      farmer_id = f.id;
      farmer_code = f.farmer_code;
    }
  }
  return {
    id: row.id,
    name: row.name,
    contact: row.contact,
    role: row.role,
    preferred_language: row.preferred_language,
    farmer_id,
    farmer_code,
  };
}

function hydrateSchedule(scheduleId: number, restrictFarmerId?: number | null): ScheduleRecord | null {
  const sched = db.prepare('SELECT * FROM schedules WHERE id = ?').get(scheduleId) as
    | {
        id: number;
        scheme_id: number;
        date: string;
        algorithm_version: string;
        created_by: string;
        status: 'active' | 'superseded';
        total_allocated_m3: number;
        total_runtime_hours: number;
        estimated_kwh: number;
        available_volume_m3: number;
        created_at: string;
      }
    | undefined;
  if (!sched) return null;

  const baseSql = `
    SELECT ss.*, f.farmer_code, u.name as farmer_name, f.zone,
           fc.crop, fc.crop_stage, p.name as pump_name,
           rd.id as r_id, rd.actual_runtime_min, rd.actual_volume_m3, rd.kwh as r_kwh,
           rd.source as r_source, rd.variance_m3, rd.variance_pct, rd.exception_flag,
           rd.exception_reason, rd.operator_note, rd.recorded_by, rd.recorded_at
    FROM schedule_slots ss
    JOIN farmers f ON f.id = ss.farmer_id
    JOIN users u ON u.id = f.user_id
    JOIN requests rq ON rq.id = ss.request_id
    JOIN fields_crops fc ON fc.id = rq.field_id
    JOIN pumps p ON p.id = ss.pump_id
    LEFT JOIN readings rd ON rd.slot_id = ss.id
    WHERE ss.schedule_id = ?
    ${restrictFarmerId ? 'AND ss.farmer_id = ?' : ''}
    ORDER BY ss.priority_rank ASC
  `;

  const rows = (
    restrictFarmerId
      ? db.prepare(baseSql).all(scheduleId, restrictFarmerId)
      : db.prepare(baseSql).all(scheduleId)
  ) as Array<Record<string, unknown>>;

  const slots: ScheduleSlotRecord[] = rows.map((r) => ({
    id: Number(r.id),
    schedule_id: Number(r.schedule_id),
    request_id: Number(r.request_id),
    farmer_id: Number(r.farmer_id),
    farmer_code: String(r.farmer_code),
    farmer_name: String(r.farmer_name),
    zone: String(r.zone),
    crop: r.crop as CropType,
    crop_stage: r.crop_stage as CropStage,
    pump_id: Number(r.pump_id),
    pump_name: String(r.pump_name),
    start_at: String(r.start_at),
    end_at: String(r.end_at),
    runtime_hours: Number(r.runtime_hours),
    allocated_m3: Number(r.allocated_m3),
    requested_m3: Number(r.requested_m3),
    planned_kwh: Number(r.planned_kwh),
    priority_rank: Number(r.priority_rank),
    priority_score: Number(r.priority_score),
    fairness_reason_en: String(r.fairness_reason_en),
    fairness_reason_or: String(r.fairness_reason_or),
    override_reason: r.override_reason ? String(r.override_reason) : null,
    status: r.status as 'scheduled' | 'completed' | 'overridden',
    reading: r.r_id
      ? {
          id: Number(r.r_id),
          slot_id: Number(r.id),
          actual_runtime_min: Number(r.actual_runtime_min),
          actual_volume_m3: Number(r.actual_volume_m3),
          kwh: Number(r.r_kwh),
          source: r.r_source as ReadingSource,
          variance_m3: Number(r.variance_m3),
          variance_pct: Number(r.variance_pct),
          exception_flag: Boolean(r.exception_flag),
          exception_reason: r.exception_reason ? String(r.exception_reason) : null,
          operator_note: String(r.operator_note ?? ''),
          recorded_by: String(r.recorded_by),
          recorded_at: String(r.recorded_at),
        }
      : null,
  }));

  return {
    ...sched,
    slots,
  };
}

// ==========================================
// 1. AUTHENTICATION & ACCOUNT RECOVERY
// ==========================================

app.post('/api/auth/login', (req, res) => {
  const { contact, password } = req.body ?? {};
  if (typeof contact !== 'string' || typeof password !== 'string' || !contact.trim() || !password) {
    res.status(400).json({ error: 'Contact/Farmer ID and password are required.' });
    return;
  }
  const cleanId = contact.trim();
  const userRow = db
    .prepare(
      `SELECT u.*
       FROM users u
       LEFT JOIN farmers f ON f.user_id = u.id
       WHERE (lower(u.contact) = lower(?) OR lower(f.farmer_code) = lower(?))
         AND u.active = 1
       LIMIT 1`,
    )
    .get(cleanId, cleanId) as
    | {
        id: number;
        name: string;
        contact: string;
        password_hash: string;
        role: UserRole;
        preferred_language: Language;
      }
    | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials. Please check your ID and password.' });
    return;
  }

  const user = buildAuthUser(userRow);
  const token = signSessionToken(user);
  res.json({ token, user });
});

app.post('/api/auth/register', (req, res) => {
  const validated = validateRegistrationInput(req.body ?? {});
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }

  const {
    name: cleanName,
    contact: cleanContact,
    password,
    role: safeRole,
    preferred_language: safeLang,
    zone: safeZone,
    area_ha: safeArea,
    crop: safeCrop,
    crop_stage: safeStage,
    soil_type: safeSoil,
    field_name: cleanFieldName,
  } = validated.data;

  const existing = db
    .prepare('SELECT id FROM users WHERE lower(contact) = lower(?)')
    .get(cleanContact) as { id: number } | undefined;
  if (existing) {
    res.status(409).json({
      error: 'An account with this Email / Login ID already exists. Please Sign In instead.',
    });
    return;
  }

  const passwordHash = hashPassword(password);
  const today = new Date().toISOString().slice(0, 10);

  const registerTx = db.transaction(() => {
    const newUserId = Number(
      db
        .prepare(
          `INSERT INTO users (name, contact, password_hash, role, preferred_language, active)
           VALUES (?, ?, ?, ?, ?, 1)`,
        )
        .run(cleanName, cleanContact, passwordHash, safeRole, safeLang).lastInsertRowid,
    );

    let generatedCode: string | null = null;
    if (safeRole === 'farmer') {
      const countRow = db.prepare('SELECT COUNT(*) as cnt FROM farmers').get() as { cnt: number };
      let seq = 101 + countRow.cnt;
      generatedCode = `FRM-${seq}`;
      while (db.prepare('SELECT id FROM farmers WHERE farmer_code = ?').get(generatedCode)) {
        seq += 1;
        generatedCode = `FRM-${seq}`;
      }

      const farmerId = Number(
        db
          .prepare(
            `INSERT INTO farmers (user_id, scheme_id, farmer_code, zone, field_area_ha, last_irrigated_at)
             VALUES (?, 1, ?, ?, ?, ?)`,
          )
          .run(newUserId, generatedCode, safeZone, safeArea, today).lastInsertRowid,
      );

      db.prepare(
        `INSERT INTO fields_crops (farmer_id, field_name, area_ha, crop, crop_stage, soil_type, sowing_date, soil_moisture_pct)
         VALUES (?, ?, ?, ?, ?, ?, ?, 45)`,
      ).run(farmerId, cleanFieldName, safeArea, safeCrop, safeStage, safeSoil, today);

      db.prepare(
        `INSERT INTO notices (target_farmer_id, title_en, title_or, body_en, body_or, severity, created_at)
         VALUES (?, ?, ?, ?, ?, 'info', ?)`,
      ).run(
        farmerId,
        `Welcome to KRUSHJAL (${generatedCode})`,
        `KRUSHJAL କୁ ସ୍ୱାଗତ (${generatedCode})`,
        `Your farm (${cleanFieldName}, ${safeArea} ha) is registered in ${safeZone}. You can sign in using "${cleanContact}" or "${generatedCode}".`,
        `ଆପଣଙ୍କ ଜମି (${cleanFieldName}, ${safeArea} ହେକ୍ଟର) ${safeZone} ରେ ପଞ୍ଜୀକୃତ ହୋଇଛି। ଆପଣ "${cleanContact}" କିମ୍ବା "${generatedCode}" ବ୍ୟବହାର କରି ଲଗଇନ୍ କରିପାରିବେ।`,
        new Date().toISOString(),
      );
    }

    return { newUserId, generatedCode };
  });

  let newUserId: number;
  let generatedCode: string | null;
  try {
    const result = registerTx();
    newUserId = result.newUserId;
    generatedCode = result.generatedCode;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      res.status(409).json({
        error: 'An account with this Email / Login ID already exists. Please Sign In instead.',
      });
      return;
    }
    res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
    return;
  }

  appendAuditEvent({
    actor_id: newUserId,
    actor_name: cleanName,
    actor_role: safeRole,
    entity_type: 'user',
    entity_id: newUserId,
    action: 'SELF_REGISTER_USER',
    after: {
      role: safeRole,
      preferred_language: safeLang,
      farmer_code: generatedCode,
    },
    reason: 'New user registered via login page form',
  });

  const user = buildAuthUser({
    id: newUserId,
    name: cleanName,
    contact: cleanContact,
    role: safeRole,
    preferred_language: safeLang,
  });
  const token = signSessionToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/demo-login', (req, res) => {
  const { contact } = req.body ?? {};
  const allowedDemoContacts = [
    'operator@krushjal.demo',
    'viewer@krushjal.demo',
    'FRM-101',
    'FRM-102',
    'FRM-103',
    'FRM-104',
    'FRM-105',
  ];
  if (typeof contact !== 'string' || !allowedDemoContacts.includes(contact)) {
    res.status(400).json({ error: 'Invalid demo profile selection.' });
    return;
  }
  const userRow = db
    .prepare('SELECT * FROM users WHERE contact = ? AND active = 1')
    .get(contact) as
    | {
        id: number;
        name: string;
        contact: string;
        role: UserRole;
        preferred_language: Language;
      }
    | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'Demo account not found.' });
    return;
  }
  const user = buildAuthUser(userRow);
  const token = signSessionToken(user);
  res.json({ token, user });
});

app.post('/api/auth/recover', (req, res) => {
  const { contact, new_password } = req.body ?? {};
  if (typeof contact !== 'string' || !contact.trim()) {
    res.status(400).json({ error: 'Please enter your registered contact or Farmer ID.' });
    return;
  }
  if (typeof new_password !== 'string' || new_password.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const userRow = db
    .prepare('SELECT id, name, role, contact FROM users WHERE lower(contact) = lower(?) AND active = 1')
    .get(contact.trim()) as { id: number; name: string; role: UserRole; contact: string } | undefined;

  if (!userRow) {
    res.status(404).json({ error: 'No active account found for that identifier.' });
    return;
  }
  // Protect operator account from unauthenticated recovery when ADMIN_PASSCODE env override is set
  if (userRow.role === 'operator' && process.env.ADMIN_PASSCODE) {
    res.status(403).json({
      error: 'Operator passcode is managed by environment policy and cannot be reset via demo recovery.',
    });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(new_password), userRow.id);
  appendAuditEvent({
    actor_id: userRow.id,
    actor_name: userRow.name,
    actor_role: userRow.role,
    entity_type: 'user',
    entity_id: userRow.id,
    action: 'ACCOUNT_RECOVERY_PASSWORD_RESET',
    reason: 'Self-service demo account recovery completed',
  });
  res.json({ message: 'Password updated successfully. You may now sign in with your new password.' });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.authUser });
});

// ==========================================
// 2. SCHEME DASHBOARD & PUMP CONFIGURATION
// ==========================================

app.get('/api/schemes/:id/dashboard', requireAuth, requireRole('operator', 'viewer'), async (req, res) => {
  const schemeId = Number(req.params.id);
  const scheme = db.prepare('SELECT * FROM schemes WHERE id = ?').get(schemeId) as Record<string, unknown> | undefined;
  if (!scheme) {
    res.status(404).json({ error: 'Scheme not found.' });
    return;
  }
  const pump = db.prepare('SELECT * FROM pumps WHERE scheme_id = ? LIMIT 1').get(schemeId) as Record<string, unknown>;
  const latestRow = db
    .prepare('SELECT id FROM schedules WHERE scheme_id = ? ORDER BY id DESC LIMIT 1')
    .get(schemeId) as { id: number } | undefined;
  const latest_schedule = latestRow ? hydrateSchedule(latestRow.id) : null;

  const reqCounts = db
    .prepare(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) as scheduled,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
       FROM requests r
       JOIN farmers f ON f.id = r.farmer_id
       WHERE f.scheme_id = ?`,
    )
    .get(schemeId) as Record<string, number>;

  const farmersCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM farmers WHERE scheme_id = ?').get(schemeId) as { cnt: number }
  ).cnt;

  const notices = db.prepare('SELECT * FROM notices ORDER BY id DESC LIMIT 6').all();
  const weather = await getWeatherAdvisory(String(scheme.district || 'cuttack'));

  const kpis = computeSchemeKpis(latest_schedule?.slots ?? [], 8.4);

  const recent_exceptions = (latest_schedule?.slots ?? [])
    .filter((s) => s.reading?.exception_flag)
    .map((s) => ({
      slot_id: s.id,
      farmer_code: s.farmer_code,
      farmer_name: s.farmer_name,
      planned_m3: s.allocated_m3,
      actual_m3: s.reading!.actual_volume_m3,
      variance_pct: s.reading!.variance_pct,
      exception_reason: s.reading!.exception_reason || 'Variance threshold exceeded',
      operator_note: s.reading!.operator_note,
      recorded_at: s.reading!.recorded_at,
    }));

  res.json({
    scheme: { ...scheme, is_demo: Boolean(scheme.is_demo) },
    pump,
    weather,
    kpis,
    latest_schedule,
    requests_summary: {
      total: reqCounts.total || 0,
      pending: reqCounts.pending || 0,
      approved: reqCounts.approved || 0,
      scheduled: reqCounts.scheduled || 0,
      completed: reqCounts.completed || 0,
    },
    notices,
    farmers_count: farmersCount,
    recent_exceptions,
  });
});

app.put('/api/schemes/:id/config', requireAuth, requireRole('operator'), (req: AuthedRequest, res) => {
  const schemeId = Number(req.params.id);
  const {
    available_volume_m3,
    rated_flow_m3_h,
    motor_power_kw,
    efficiency_factor,
    max_hours_day,
    operating_start_hour,
    operating_end_hour,
    distribution_zones,
  } = req.body ?? {};

  const vol = Number(available_volume_m3);
  const flow = Number(rated_flow_m3_h);
  const kw = Number(motor_power_kw);
  const eff = Number(efficiency_factor ?? 0.85);
  const maxHrs = Number(max_hours_day);
  const startHr = Number(operating_start_hour);
  const endHr = Number(operating_end_hour);

  if (
    !Number.isFinite(vol) || vol < 20 || vol > 50000 ||
    !Number.isFinite(flow) || flow <= 0 || flow > 1000 ||
    !Number.isFinite(kw) || kw <= 0 || kw > 500 ||
    !Number.isFinite(eff) || eff < 0.4 || eff > 1 ||
    !Number.isFinite(maxHrs) || maxHrs < 1 || maxHrs > 24 ||
    !Number.isInteger(startHr) || !Number.isInteger(endHr) || startHr < 0 || endHr > 24 || endHr <= startHr
  ) {
    res.status(400).json({ error: 'Invalid pump or scheme configuration values. Check numeric ranges.' });
    return;
  }

  const prevScheme = db.prepare('SELECT * FROM schemes WHERE id = ?').get(schemeId);
  const prevPump = db.prepare('SELECT * FROM pumps WHERE scheme_id = ? LIMIT 1').get(schemeId);
  if (!prevScheme || !prevPump) {
    res.status(404).json({ error: 'Scheme or pump not found.' });
    return;
  }

  const startStr = `${String(startHr).padStart(2, '0')}:00`;
  const endStr = `${String(endHr).padStart(2, '0')}:00`;

  db.prepare(
    `UPDATE schemes SET available_volume_m3 = ?, operating_window_start = ?, operating_window_end = ? WHERE id = ?`,
  ).run(vol, startStr, endStr, schemeId);

  db.prepare(
    `UPDATE pumps SET rated_flow_m3_h = ?, motor_power_kw = ?, efficiency_factor = ?, max_hours_day = ?, operating_start_hour = ?, operating_end_hour = ?, distribution_zones = ? WHERE scheme_id = ?`,
  ).run(flow, kw, eff, maxHrs, startHr, endHr, String(distribution_zones || 'Zone A, Zone B, Zone C').slice(0, 120), schemeId);

  const nextScheme = db.prepare('SELECT * FROM schemes WHERE id = ?').get(schemeId);
  const nextPump = db.prepare('SELECT * FROM pumps WHERE scheme_id = ? LIMIT 1').get(schemeId);

  appendAuditEvent({
    actor_id: req.authUser!.id,
    actor_name: req.authUser!.name,
    actor_role: req.authUser!.role,
    entity_type: 'pump_config',
    entity_id: schemeId,
    action: 'UPDATE_SCHEME_PUMP_CONFIG',
    before: { scheme: prevScheme, pump: prevPump },
    after: { scheme: nextScheme, pump: nextPump },
    reason: 'Operator updated source availability and pump parameters',
  });

  res.json({ scheme: nextScheme, pump: nextPump });
});

// ==========================================
// 3. FARMERS & FIELD REGISTRY
// ==========================================

app.get('/api/farmers/me', requireAuth, requireRole('farmer'), async (req: AuthedRequest, res) => {
  const farmer = db
    .prepare(
      `SELECT f.*, u.name, u.contact, u.preferred_language
       FROM farmers f JOIN users u ON u.id = f.user_id
       WHERE f.user_id = ?`,
    )
    .get(req.authUser!.id) as Record<string, unknown> | undefined;

  if (!farmer) {
    res.status(404).json({ error: 'Farmer profile not found.' });
    return;
  }

  const scheme = db.prepare('SELECT * FROM schemes WHERE id = ?').get(farmer.scheme_id);
  const fields = db.prepare('SELECT * FROM fields_crops WHERE farmer_id = ?').all(farmer.id);
  const requests = db
    .prepare(
      `SELECT r.*, fc.field_name, fc.area_ha, fc.crop, fc.crop_stage, fc.soil_type,
              f.farmer_code, u.name as farmer_name, f.zone
       FROM requests r
       JOIN fields_crops fc ON fc.id = r.field_id
       JOIN farmers f ON f.id = r.farmer_id
       JOIN users u ON u.id = f.user_id
       WHERE r.farmer_id = ?
       ORDER BY r.id DESC`,
    )
    .all(farmer.id);

  const latestSchedRow = db
    .prepare('SELECT id FROM schedules WHERE scheme_id = ? ORDER BY id DESC LIMIT 1')
    .get(farmer.scheme_id) as { id: number } | undefined;

  const latestSchedule = latestSchedRow ? hydrateSchedule(latestSchedRow.id, Number(farmer.id)) : null;

  const notices = db
    .prepare('SELECT * FROM notices WHERE target_farmer_id IS NULL OR target_farmer_id = ? ORDER BY id DESC LIMIT 8')
    .all(farmer.id);

  const weather = await getWeatherAdvisory('cuttack');

  res.json({
    farmer: { ...farmer, fields },
    scheme,
    requests,
    my_slots: latestSchedule?.slots ?? [],
    schedule_date: latestSchedule?.date ?? null,
    notices,
    weather,
  });
});

app.get('/api/farmers', requireAuth, requireRole('operator', 'viewer'), (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT f.*, u.name, u.contact, u.preferred_language
       FROM farmers f
       JOIN users u ON u.id = f.user_id
       ORDER BY f.farmer_code ASC`,
    )
    .all() as Array<Record<string, unknown>>;

  const farmers = rows.map((f) => {
    const fields = db.prepare('SELECT * FROM fields_crops WHERE farmer_id = ?').all(f.id);
    return {
      ...f,
      // Minimize personal data exposure for department viewer
      contact: req.authUser!.role === 'operator' ? f.contact : 'Protected',
      fields,
    };
  });

  res.json({ farmers });
});

app.post('/api/farmers', requireAuth, requireRole('operator'), (req: AuthedRequest, res) => {
  const {
    name,
    farmer_code,
    zone,
    field_name,
    area_ha,
    crop,
    crop_stage,
    soil_type,
    sowing_date,
    soil_moisture_pct,
    preferred_language,
  } = req.body ?? {};

  const area = Number(area_ha);
  if (
    typeof name !== 'string' || !name.trim() ||
    typeof farmer_code !== 'string' || !farmer_code.trim() ||
    typeof zone !== 'string' || !zone.trim() ||
    !Number.isFinite(area) || area <= 0 || area > 50
  ) {
    res.status(400).json({ error: 'Name, Farmer Code, Zone, and valid Field Area (0.01–50 ha) are required.' });
    return;
  }

  const code = farmer_code.trim().toUpperCase();
  const exists = db.prepare('SELECT id FROM farmers WHERE farmer_code = ?').get(code);
  if (exists) {
    res.status(409).json({ error: `Farmer code "${code}" is already registered.` });
    return;
  }

  const lang: Language = preferred_language === 'or' ? 'or' : 'en';
  const uid = Number(
    db
      .prepare(
        `INSERT INTO users (name, contact, password_hash, role, preferred_language, active)
         VALUES (?, ?, ?, 'farmer', ?, 1)`,
      )
      .run(name.trim(), code, hashPassword('farmer123'), lang).lastInsertRowid,
  );

  const lastIrrig = new Date(Date.now() - 4 * 86400_000).toISOString().slice(0, 10);
  const fid = Number(
    db
      .prepare(
        `INSERT INTO farmers (user_id, scheme_id, farmer_code, zone, field_area_ha, last_irrigated_at)
         VALUES (?, 1, ?, ?, ?, ?)`,
      )
      .run(uid, code, zone.trim(), area, lastIrrig).lastInsertRowid,
  );

  const validCrops: CropType[] = ['paddy', 'brinjal', 'groundnut', 'green_gram', 'sugarcane'];
  const validStages: CropStage[] = ['initial', 'vegetative', 'flowering', 'mid_season', 'late_season'];
  const validSoils: SoilType[] = ['clay_loam', 'silty_clay', 'loam', 'sandy_loam'];

  const safeCrop: CropType = validCrops.includes(crop) ? crop : 'paddy';
  const safeStage: CropStage = validStages.includes(crop_stage) ? crop_stage : 'vegetative';
  const safeSoil: SoilType = validSoils.includes(soil_type) ? soil_type : 'clay_loam';
  const moisture =
    soil_moisture_pct !== '' && soil_moisture_pct !== null && soil_moisture_pct !== undefined
      ? Math.max(0, Math.min(100, Number(soil_moisture_pct)))
      : null;

  db.prepare(
    `INSERT INTO fields_crops (farmer_id, field_name, area_ha, crop, crop_stage, soil_type, sowing_date, soil_moisture_pct)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    fid,
    String(field_name || `Plot ${code}`).trim(),
    area,
    safeCrop,
    safeStage,
    safeSoil,
    String(sowing_date || new Date().toISOString().slice(0, 10)),
    moisture,
  );

  appendAuditEvent({
    actor_id: req.authUser!.id,
    actor_name: req.authUser!.name,
    actor_role: req.authUser!.role,
    entity_type: 'farmer',
    entity_id: code,
    action: 'REGISTER_FARMER_AND_FIELD',
    after: { farmer_code: code, name: name.trim(), zone: zone.trim(), area_ha: area, crop: safeCrop, crop_stage: safeStage },
    reason: 'New farmer and field registered in demo scheme',
  });

  res.status(201).json({ id: fid, farmer_code: code });
});

// ==========================================
// 4. IRRIGATION REQUESTS & DEMAND ESTIMATOR
// ==========================================

app.post('/api/demand/estimate', requireAuth, (req, res) => {
  try {
    const { crop, crop_stage, area_ha, eto_mm_day, effective_rainfall_mm, soil_type, soil_moisture_pct, irrigation_interval_days } =
      req.body ?? {};
    const result = estimateCropWaterDemand({
      crop,
      crop_stage,
      area_ha: Number(area_ha),
      eto_mm_day: Number(eto_mm_day),
      effective_rainfall_mm: Number(effective_rainfall_mm),
      soil_type,
      soil_moisture_pct:
        soil_moisture_pct === '' || soil_moisture_pct === null || soil_moisture_pct === undefined
          ? null
          : Number(soil_moisture_pct),
      irrigation_interval_days: Number(irrigation_interval_days || 3),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid demand parameters.' });
  }
});

app.get('/api/requests', requireAuth, (req: AuthedRequest, res) => {
  const { date, status } = req.query;
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (req.authUser!.role === 'farmer') {
    clauses.push('r.farmer_id = ?');
    params.push(req.authUser!.farmer_id);
  }
  if (typeof date === 'string' && date.trim()) {
    clauses.push('r.requested_date = ?');
    params.push(date.trim());
  }
  if (typeof status === 'string' && status.trim() && status !== 'all') {
    clauses.push('r.status = ?');
    params.push(status.trim());
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT r.*, f.farmer_code, u.name as farmer_name, f.zone,
              fc.field_name, fc.area_ha, fc.crop, fc.crop_stage, fc.soil_type
       FROM requests r
       JOIN farmers f ON f.id = r.farmer_id
       JOIN users u ON u.id = f.user_id
       JOIN fields_crops fc ON fc.id = r.field_id
       ${where}
       ORDER BY r.priority_score DESC, r.id DESC`,
    )
    .all(...params);

  res.json({ requests: rows });
});

app.post('/api/requests', requireAuth, requireRole('farmer', 'operator'), async (req: AuthedRequest, res) => {
  const {
    field_id,
    requested_date,
    preferred_window,
    urgency_reason,
    requested_volume_m3,
    days_since_irrigation,
  } = req.body ?? {};

  const fid = Number(field_id);
  if (!Number.isInteger(fid) || fid <= 0) {
    res.status(400).json({ error: 'Valid field selection is required.' });
    return;
  }

  const fieldRow = db
    .prepare(
      `SELECT fc.*, f.id as farmer_id, f.user_id, f.farmer_code, f.zone, u.name as farmer_name
       FROM fields_crops fc
       JOIN farmers f ON f.id = fc.farmer_id
       JOIN users u ON u.id = f.user_id
       WHERE fc.id = ?`,
    )
    .get(fid) as Record<string, unknown> | undefined;

  if (!fieldRow) {
    res.status(404).json({ error: 'Field record not found.' });
    return;
  }

  // Enforce ownership: Farmers can ONLY create requests for their own fields
  if (req.authUser!.role === 'farmer' && Number(fieldRow.user_id) !== req.authUser!.id) {
    res.status(403).json({ error: 'Farmers may only submit irrigation requests for their own registered fields.' });
    return;
  }

  const weather = await getWeatherAdvisory('cuttack');
  const est = estimateCropWaterDemand({
    crop: fieldRow.crop as CropType,
    crop_stage: fieldRow.crop_stage as CropStage,
    area_ha: Number(fieldRow.area_ha),
    eto_mm_day: weather.eto_mm_day,
    effective_rainfall_mm: weather.effective_rainfall_mm,
    soil_type: fieldRow.soil_type as SoilType,
    soil_moisture_pct: fieldRow.soil_moisture_pct !== null ? Number(fieldRow.soil_moisture_pct) : null,
    irrigation_interval_days: 3,
  });

  const reqVol =
    requested_volume_m3 !== undefined && requested_volume_m3 !== '' && Number(requested_volume_m3) > 0
      ? Number(Number(requested_volume_m3).toFixed(1))
      : est.volume_m3;

  if (!Number.isFinite(reqVol) || reqVol <= 0 || reqVol > 2000) {
    res.status(400).json({ error: 'Requested volume must be between 1 and 2000 m³.' });
    return;
  }

  const daysGap = Math.max(0, Math.min(30, Number(days_since_irrigation ?? 4)));
  const urgencyText = String(urgency_reason ?? '').trim().slice(0, 240);
  const scoreInfo = scoreRequestPriority({
    id: 0,
    farmer_id: Number(fieldRow.farmer_id),
    farmer_code: String(fieldRow.farmer_code),
    farmer_name: String(fieldRow.farmer_name),
    zone: String(fieldRow.zone),
    crop: fieldRow.crop as CropType,
    crop_stage: fieldRow.crop_stage as CropStage,
    requested_volume_m3: reqVol,
    estimated_demand_m3: est.volume_m3,
    days_since_irrigation: daysGap,
    request_age_hours: 0,
    urgency_reason: urgencyText,
    status: 'pending',
  });

  const targetDate =
    typeof requested_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(requested_date)
      ? requested_date
      : new Date().toISOString().slice(0, 10);

  const initialStatus = req.authUser!.role === 'operator' ? 'approved' : 'pending';
  const nowIso = new Date().toISOString();

  const reqId = Number(
    db
      .prepare(
        `INSERT INTO requests
          (farmer_id, field_id, requested_date, preferred_window, urgency_reason, estimated_demand_m3, requested_volume_m3, priority_score, priority_tier, status, approval_note, days_since_irrigation, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        Number(fieldRow.farmer_id),
        fid,
        targetDate,
        String(preferred_window || 'Morning (06:00–12:00)').slice(0, 60),
        urgencyText,
        est.volume_m3,
        reqVol,
        scoreInfo.score,
        scoreInfo.tier,
        initialStatus,
        initialStatus === 'approved' ? 'Entered & approved by operator' : null,
        daysGap,
        nowIso,
      ).lastInsertRowid,
  );

  appendAuditEvent({
    actor_id: req.authUser!.id,
    actor_name: req.authUser!.name,
    actor_role: req.authUser!.role,
    entity_type: 'request',
    entity_id: reqId,
    action: 'CREATE_IRRIGATION_REQUEST',
    after: {
      farmer_code: fieldRow.farmer_code,
      requested_date: targetDate,
      estimated_demand_m3: est.volume_m3,
      requested_volume_m3: reqVol,
      priority_score: scoreInfo.score,
      status: initialStatus,
    },
    reason: urgencyText || 'Irrigation demand request submitted',
  });

  res.status(201).json({ id: reqId, estimated_demand: est, priority: scoreInfo, status: initialStatus });
});

app.patch('/api/requests/:id/status', requireAuth, requireRole('operator'), (req: AuthedRequest, res) => {
  const reqId = Number(req.params.id);
  const { status, approval_note } = req.body ?? {};
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    res.status(400).json({ error: 'Status must be approved, rejected, or pending.' });
    return;
  }

  const prev = db.prepare('SELECT * FROM requests WHERE id = ?').get(reqId);
  if (!prev) {
    res.status(404).json({ error: 'Request not found.' });
    return;
  }

  db.prepare('UPDATE requests SET status = ?, approval_note = ? WHERE id = ?').run(
    status,
    String(approval_note || '').slice(0, 200),
    reqId,
  );

  const after = db.prepare('SELECT * FROM requests WHERE id = ?').get(reqId);
  appendAuditEvent({
    actor_id: req.authUser!.id,
    actor_name: req.authUser!.name,
    actor_role: req.authUser!.role,
    entity_type: 'request',
    entity_id: reqId,
    action: `REQUEST_${String(status).toUpperCase()}`,
    before: prev,
    after,
    reason: String(approval_note || `Operator marked request ${status}`),
  });

  res.json({ request: after });
});

// ==========================================
// 5. FAIR SCHEDULING ENGINE & SLOT OVERRIDES
// ==========================================

app.post('/api/schedules/generate', requireAuth, requireRole('operator'), (req: AuthedRequest, res) => {
  const schemeId = Number(req.body?.scheme_id || 1);
  const scheduleDate =
    typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
      ? req.body.date
      : new Date().toISOString().slice(0, 10);

  const scheme = db.prepare('SELECT * FROM schemes WHERE id = ?').get(schemeId) as Record<string, unknown> | undefined;
  const pump = db.prepare('SELECT * FROM pumps WHERE scheme_id = ? LIMIT 1').get(schemeId) as Record<string, unknown> | undefined;
  if (!scheme || !pump) {
    res.status(404).json({ error: 'Scheme or pump configuration not found.' });
    return;
  }

  // Pull pending/approved/scheduled requests for scheduling (so operator can re-run fair schedule cleanly)
  const rawRequests = db
    .prepare(
      `SELECT r.*, f.farmer_code, u.name as farmer_name, f.zone, fc.crop, fc.crop_stage
       FROM requests r
       JOIN farmers f ON f.id = r.farmer_id
       JOIN users u ON u.id = f.user_id
       JOIN fields_crops fc ON fc.id = r.field_id
       WHERE f.scheme_id = ? AND r.status IN ('pending', 'approved', 'scheduled')
       ORDER BY r.id ASC`,
    )
    .all(schemeId) as Array<Record<string, unknown>>;

  // Find previous schedule top farmers for fairness tie-break rotation
  const prevSched = db
    .prepare('SELECT id FROM schedules WHERE scheme_id = ? ORDER BY id DESC LIMIT 1')
    .get(schemeId) as { id: number } | undefined;
  const previous_first_farmer_ids = prevSched
    ? (
        db
          .prepare('SELECT farmer_id FROM schedule_slots WHERE schedule_id = ? ORDER BY priority_rank ASC LIMIT 2')
          .all(prevSched.id) as Array<{ farmer_id: number }>
      ).map((x) => x.farmer_id)
    : [];

  const nowMs = Date.now();
  const schedulable = rawRequests.map((r) => ({
    id: Number(r.id),
    farmer_id: Number(r.farmer_id),
    farmer_code: String(r.farmer_code),
    farmer_name: String(r.farmer_name),
    zone: String(r.zone),
    crop: r.crop as CropType,
    crop_stage: r.crop_stage as CropStage,
    requested_volume_m3: Number(r.requested_volume_m3),
    estimated_demand_m3: Number(r.estimated_demand_m3),
    days_since_irrigation: Number(r.days_since_irrigation),
    request_age_hours: Math.max(0, (nowMs - Date.parse(String(r.created_at))) / 3600_000),
    urgency_reason: String(r.urgency_reason ?? ''),
    status: String(r.status),
  }));

  const plan = generateFairSchedule(schedulable, {
    schedule_date: scheduleDate,
    available_volume_m3: Number(scheme.available_volume_m3),
    pump_id: Number(pump.id),
    pump_name: String(pump.name),
    rated_flow_m3_h: Number(pump.rated_flow_m3_h),
    motor_power_kw: Number(pump.motor_power_kw),
    efficiency_factor: Number(pump.efficiency_factor),
    max_hours_day: Number(pump.max_hours_day),
    operating_start_hour: Number(pump.operating_start_hour),
    operating_end_hour: Number(pump.operating_end_hour),
    previous_first_farmer_ids,
  });

  if (plan.slots.length === 0) {
    res.status(400).json({
      error: 'No eligible open irrigation requests available to schedule. Add or approve requests first.',
    });
    return;
  }

  db.prepare(`UPDATE schedules SET status = 'superseded' WHERE scheme_id = ? AND status = 'active'`).run(schemeId);

  const nowIso = new Date().toISOString();
  const newSchedId = Number(
    db
      .prepare(
        `INSERT INTO schedules (scheme_id, date, algorithm_version, created_by, status, total_allocated_m3, total_runtime_hours, estimated_kwh, available_volume_m3, created_at)
         VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
      )
      .run(
        schemeId,
        scheduleDate,
        plan.algorithm_version,
        req.authUser!.name,
        plan.total_allocated_m3,
        plan.total_runtime_hours,
        plan.estimated_kwh,
        Number(scheme.available_volume_m3),
        nowIso,
      ).lastInsertRowid,
  );

  const insertSlot = db.prepare(
    `INSERT INTO schedule_slots
      (schedule_id, request_id, farmer_id, pump_id, start_at, end_at, runtime_hours, allocated_m3, requested_m3, planned_kwh, priority_rank, priority_score, fairness_reason_en, fairness_reason_or, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled')`,
  );

  for (const s of plan.slots) {
    insertSlot.run(
      newSchedId,
      s.request_id,
      s.farmer_id,
      s.pump_id,
      s.start_at,
      s.end_at,
      s.runtime_hours,
      s.allocated_m3,
      s.requested_m3,
      s.planned_kwh,
      s.priority_rank,
      s.priority_score,
      s.fairness_reason_en,
      s.fairness_reason_or,
    );
    db.prepare(`UPDATE requests SET status = 'scheduled' WHERE id = ?`).run(s.request_id);
    db.prepare(
      `INSERT INTO notices (target_farmer_id, title_en, title_or, body_en, body_or, severity, created_at)
       VALUES (?, ?, ?, ?, ?, 'info', ?)`,
    ).run(
      s.farmer_id,
      `Slot #${s.priority_rank} assigned (${s.start_at}–${s.end_at})`,
      `ସ୍ଲଟ୍ #${s.priority_rank} ନିର୍ଦ୍ଧାରିତ (${s.start_at}–${s.end_at})`,
      `Allocated ${s.allocated_m3} m³ (${s.runtime_hours} h) on ${s.pump_name}. ${s.fairness_reason_en}`,
      `${s.pump_name} ରେ ${s.allocated_m3} m³ (${s.runtime_hours} ଘଣ୍ଟା) ଆବଣ୍ଟିତ। ${s.fairness_reason_or}`,
      nowIso,
    );
  }

  appendAuditEvent({
    actor_id: req.authUser!.id,
    actor_name: req.authUser!.name,
    actor_role: req.authUser!.role,
    entity_type: 'schedule',
    entity_id: newSchedId,
    action: 'GENERATE_SCHEDULE',
    after: {
      date: scheduleDate,
      algorithm_version: plan.algorithm_version,
      slots_created: plan.slots.length,
      excluded_count: plan.excluded_requests.length,
      total_allocated_m3: plan.total_allocated_m3,
      total_runtime_hours: plan.total_runtime_hours,
      estimated_kwh: plan.estimated_kwh,
    },
    reason: `Deterministic fair schedule generated (${plan.slots.length} non-overlapping slots)`,
  });

  const hydrated = hydrateSchedule(newSchedId);
  res.status(201).json({ schedule: hydrated, excluded_requests: plan.excluded_requests });
});

app.get('/api/schedules/latest/:schemeId', requireAuth, (req: AuthedRequest, res) => {
  const schemeId = Number(req.params.schemeId || 1);
  const row = db
    .prepare('SELECT id FROM schedules WHERE scheme_id = ? ORDER BY id DESC LIMIT 1')
    .get(schemeId) as { id: number } | undefined;
  if (!row) {
    res.json({ schedule: null });
    return;
  }
  const restrictFarmer = req.authUser!.role === 'farmer' ? req.authUser!.farmer_id : null;
  res.json({ schedule: hydrateSchedule(row.id, restrictFarmer) });
});

app.get('/api/schedules/:id', requireAuth, (req: AuthedRequest, res) => {
  const schedId = Number(req.params.id);
  const restrictFarmer = req.authUser!.role === 'farmer' ? req.authUser!.farmer_id : null;
  const schedule = hydrateSchedule(schedId, restrictFarmer);
  if (!schedule) {
    res.status(404).json({ error: 'Schedule not found.' });
    return;
  }
  res.json({ schedule });
});

app.patch('/api/slots/:id/override', requireAuth, requireRole('operator'), (req: AuthedRequest, res) => {
  const slotId = Number(req.params.id);
  const { allocated_m3, reason } = req.body ?? {};
  const newVol = Number(allocated_m3);

  if (!Number.isFinite(newVol) || newVol < 5 || newVol > 1000) {
    res.status(400).json({ error: 'Override volume must be between 5 and 1000 m³.' });
    return;
  }
  if (typeof reason !== 'string' || reason.trim().length < 5) {
    res.status(400).json({ error: 'An explicit operator override reason (min 5 characters) is mandatory for audit logging.' });
    return;
  }

  const slot = db.prepare('SELECT * FROM schedule_slots WHERE id = ?').get(slotId) as Record<string, unknown> | undefined;
  if (!slot) {
    res.status(404).json({ error: 'Schedule slot not found.' });
    return;
  }

  const pump = db.prepare('SELECT * FROM pumps WHERE id = ?').get(slot.pump_id) as Record<string, unknown>;
  const runtime = calculatePumpRuntime(newVol, Number(pump.rated_flow_m3_h), Number(pump.max_hours_day));
  const energy = calculateEnergyEstimate(Number(pump.motor_power_kw), runtime.runtime_hours, Number(pump.efficiency_factor), false);

  db.prepare(
    `UPDATE schedule_slots
     SET allocated_m3 = ?, runtime_hours = ?, planned_kwh = ?, override_reason = ?, status = 'overridden'
     WHERE id = ?`,
  ).run(newVol, runtime.runtime_hours, energy.estimated_kwh, reason.trim().slice(0, 240), slotId);

  // Recalculate schedule totals
  const totals = db
    .prepare(
      `SELECT SUM(allocated_m3) as vol, SUM(runtime_hours) as hrs, SUM(planned_kwh) as kwh
       FROM schedule_slots WHERE schedule_id = ?`,
    )
    .get(slot.schedule_id) as { vol: number; hrs: number; kwh: number };

  db.prepare(
    `UPDATE schedules SET total_allocated_m3 = ?, total_runtime_hours = ?, estimated_kwh = ? WHERE id = ?`,
  ).run(Number(totals.vol.toFixed(1)), Number(totals.hrs.toFixed(2)), Number(totals.kwh.toFixed(2)), slot.schedule_id);

  const after = db.prepare('SELECT * FROM schedule_slots WHERE id = ?').get(slotId);
  appendAuditEvent({
    actor_id: req.authUser!.id,
    actor_name: req.authUser!.name,
    actor_role: req.authUser!.role,
    entity_type: 'schedule_slot',
    entity_id: slotId,
    action: 'OPERATOR_OVERRIDE_SLOT',
    before: { allocated_m3: slot.allocated_m3, runtime_hours: slot.runtime_hours, planned_kwh: slot.planned_kwh },
    after: { allocated_m3: newVol, runtime_hours: runtime.runtime_hours, planned_kwh: energy.estimated_kwh },
    reason: reason.trim(),
  });

  res.json({ slot: after, schedule: hydrateSchedule(Number(slot.schedule_id)) });
});

// ==========================================
// 6. PUMP SIMULATION & ACTUAL READINGS
// ==========================================

app.post('/api/slots/:id/readings', requireAuth, requireRole('operator'), (req: AuthedRequest, res) => {
  const slotId = Number(req.params.id);
  const { actual_runtime_min, actual_volume_m3, kwh, source, operator_note } = req.body ?? {};

  const slot = db.prepare('SELECT * FROM schedule_slots WHERE id = ?').get(slotId) as Record<string, unknown> | undefined;
  if (!slot) {
    res.status(404).json({ error: 'Schedule slot not found.' });
    return;
  }

  const runtimeMin = Number(actual_runtime_min);
  const actualVol = Number(actual_volume_m3);
  const actualKwh = Number(kwh);
  const safeSource: ReadingSource = ['simulated', 'manual', 'meter'].includes(source) ? source : 'manual';

  if (
    !Number.isFinite(runtimeMin) || runtimeMin <= 0 || runtimeMin > 1440 ||
    !Number.isFinite(actualVol) || actualVol < 0 || actualVol > 5000 ||
    !Number.isFinite(actualKwh) || actualKwh < 0 || actualKwh > 5000
  ) {
    res.status(400).json({ error: 'Actual runtime, delivered volume, and energy must be valid positive numbers.' });
    return;
  }

  const variance = evaluateReadingVariance(
    Number(slot.allocated_m3),
    actualVol,
    Number(slot.runtime_hours),
    runtimeMin,
    actualKwh,
    Number(slot.planned_kwh),
  );

  const existing = db.prepare('SELECT * FROM readings WHERE slot_id = ?').get(slotId);
  const nowIso = new Date().toISOString();
  const cleanNote = String(operator_note ?? '').trim().slice(0, 300);

  if (existing) {
    db.prepare(
      `UPDATE readings
       SET actual_runtime_min = ?, actual_volume_m3 = ?, kwh = ?, source = ?, variance_m3 = ?, variance_pct = ?, exception_flag = ?, exception_reason = ?, operator_note = ?, recorded_by = ?, recorded_at = ?
       WHERE slot_id = ?`,
    ).run(
      runtimeMin,
      actualVol,
      actualKwh,
      safeSource,
      variance.variance_m3,
      variance.variance_pct,
      variance.exception_flag ? 1 : 0,
      variance.exception_reason,
      cleanNote,
      req.authUser!.name,
      nowIso,
      slotId,
    );
  } else {
    db.prepare(
      `INSERT INTO readings
        (slot_id, actual_runtime_min, actual_volume_m3, kwh, source, variance_m3, variance_pct, exception_flag, exception_reason, operator_note, recorded_by, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      slotId,
      runtimeMin,
      actualVol,
      actualKwh,
      safeSource,
      variance.variance_m3,
      variance.variance_pct,
      variance.exception_flag ? 1 : 0,
      variance.exception_reason,
      cleanNote,
      req.authUser!.name,
      nowIso,
    );
  }

  db.prepare(`UPDATE schedule_slots SET status = 'completed' WHERE id = ?`).run(slotId);
  db.prepare(`UPDATE requests SET status = 'completed' WHERE id = ?`).run(slot.request_id);

  appendAuditEvent({
    actor_id: req.authUser!.id,
    actor_name: req.authUser!.name,
    actor_role: req.authUser!.role,
    entity_type: 'reading',
    entity_id: slotId,
    action: existing ? 'UPDATE_SLOT_READING' : `RECORD_${safeSource.toUpperCase()}_READING`,
    before: existing ?? null,
    after: {
      slot_id: slotId,
      actual_runtime_min: runtimeMin,
      actual_volume_m3: actualVol,
      kwh: actualKwh,
      source: safeSource,
      variance_m3: variance.variance_m3,
      variance_pct: variance.variance_pct,
      exception_flag: variance.exception_flag,
    },
    reason: cleanNote || variance.exception_reason || 'Actual pump reading recorded',
  });

  if (variance.exception_flag) {
    db.prepare(
      `INSERT INTO notices (target_farmer_id, title_en, title_or, body_en, body_or, severity, created_at)
       VALUES (?, ?, ?, ?, ?, 'alert', ?)`,
    ).run(
      Number(slot.farmer_id),
      `Water delivery discrepancy logged (${variance.variance_pct}%)`,
      `ଜଳ ଯୋଗାଣ ବ୍ୟତିକ୍ରମ ଚିହ୍ନିତ (${variance.variance_pct}%)`,
      `Planned ${slot.allocated_m3} m³ vs recorded ${actualVol} m³ (${safeSource}). Operator note: ${cleanNote || 'Logged for review'}.`,
      `ଯୋଜନା ${slot.allocated_m3} m³ ବନାମ ପ୍ରକୃତ ${actualVol} m³ (${safeSource})। ଅପରେଟର ଟିପ୍ପଣୀ: ${cleanNote || 'ସମୀକ୍ଷା ପାଇଁ ପଞ୍ଜୀକୃତ'}।`,
      nowIso,
    );
  }

  res.status(201).json({
    reading: db.prepare('SELECT * FROM readings WHERE slot_id = ?').get(slotId),
    variance,
    schedule: hydrateSchedule(Number(slot.schedule_id)),
  });
});

// ==========================================
// 7. WATER & ENERGY AUDIT (APPEND-ONLY LEDGER)
// ==========================================

app.get('/api/audits/:schemeId', requireAuth, requireRole('operator', 'viewer'), (req, res) => {
  const schemeId = Number(req.params.schemeId || 1);
  const latestSched = db
    .prepare('SELECT id FROM schedules WHERE scheme_id = ? ORDER BY id DESC LIMIT 1')
    .get(schemeId) as { id: number } | undefined;

  const schedule = latestSched ? hydrateSchedule(latestSched.id) : null;
  const kpis = computeSchemeKpis(schedule?.slots ?? [], 8.4);

  const audit_events = db
    .prepare('SELECT * FROM audit_events ORDER BY id DESC LIMIT 100')
    .all();

  const readings_comparison = (schedule?.slots ?? []).map((s) => ({
    slot_id: s.id,
    priority_rank: s.priority_rank,
    farmer_code: s.farmer_code,
    farmer_name: s.farmer_name,
    zone: s.zone,
    crop: s.crop,
    start_at: s.start_at,
    end_at: s.end_at,
    planned_m3: s.allocated_m3,
    actual_m3: s.reading?.actual_volume_m3 ?? null,
    planned_runtime_min: Math.round(s.runtime_hours * 60),
    actual_runtime_min: s.reading?.actual_runtime_min ?? null,
    planned_kwh: s.planned_kwh,
    actual_kwh: s.reading?.kwh ?? null,
    variance_m3: s.reading?.variance_m3 ?? null,
    variance_pct: s.reading?.variance_pct ?? null,
    source: s.reading?.source ?? null,
    exception_flag: s.reading?.exception_flag ?? false,
    exception_reason: s.reading?.exception_reason ?? null,
    operator_note: s.reading?.operator_note ?? '',
    recorded_at: s.reading?.recorded_at ?? null,
  }));

  res.json({
    scheme_id: schemeId,
    schedule_id: schedule?.id ?? null,
    schedule_date: schedule?.date ?? null,
    kpis,
    readings_comparison,
    audit_events,
  });
});

// ==========================================
// 8. WEATHER, ML EVALUATION & BILINGUAL COPILOT
// ==========================================

app.get('/api/weather', requireAuth, async (req, res) => {
  const location = typeof req.query.location === 'string' ? req.query.location : 'cuttack';
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const weather = await getWeatherAdvisory(location, forceRefresh);
  res.json(weather);
});

app.get('/api/ml/evaluation', requireAuth, requireRole('operator', 'viewer'), (_req, res) => {
  const result = runSyntheticMlEvaluation();
  res.json(result);
});

app.post('/api/simulator/analyze', requireAuth, (req, res) => {
  const { moisture, motor_temp, crop_stage, rain } = req.body ?? {};
  const result = evaluatePumpSafetySimulation({
    moisture: Number(moisture ?? 35),
    motor_temp: Number(motor_temp ?? 48),
    crop_stage: crop_stage === 'vegetative' || crop_stage === 'harvest' ? crop_stage : 'flowering',
    rain: Boolean(rain),
  });
  res.json(result);
});

app.get('/api/simulator/weekly-savings', requireAuth, (_req, res) => {
  res.json(getWeeklyTimerVsKlyvantaAudit(7));
});

app.post('/api/copilot/query', requireAuth, async (req: AuthedRequest, res) => {
  const { question, language } = req.body ?? {};
  if (typeof question !== 'string' || question.trim().length < 2) {
    res.status(400).json({ error: 'Please enter a question for the KRUSHJAL Copilot.' });
    return;
  }
  const safeLang: Language = language === 'or' ? 'or' : 'en';
  try {
    const result = await answerCopilotQuery({
      user: req.authUser!,
      question: question.trim().slice(0, 600),
      language: safeLang,
    });
    res.json(result);
  } catch (err) {
    const raw = err instanceof Error ? err.message : '';
    const friendly =
      raw.includes('GEMINI_API_KEY')
        ? raw
        : raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')
          ? 'Helper is busy right now due to high traffic. Please tap or ask again in a few seconds.'
          : raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')
            ? 'Helper limit reached right now. Please try again in a moment.'
            : 'Helper could not reply right now. Please try again in a moment.';
    res.status(502).json({
      error: friendly,
    });
  }
});

// ==========================================
// SERVER STARTUP (VITE DEV MIDDLEWARE OR DIST)
// ==========================================

async function startServer() {
  const PORT = 3000;
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KRUSHJAL server listening on http://localhost:${PORT}`);
  });
}

startServer();
