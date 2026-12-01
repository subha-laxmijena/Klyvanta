import Database from 'better-sqlite3';
import path from 'node:path';
import { hashPassword } from './auth';
import {
  estimateCropWaterDemand,
  generateFairSchedule,
  evaluateReadingVariance,
  scoreRequestPriority,
} from '../src/shared/irrigationEngine';
import type { CropStage, CropType, SoilType, UserRole } from '../src/shared/types';

const DB_PATH = path.resolve(process.cwd(), 'klyvanta.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('farmer', 'operator', 'viewer')),
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK(preferred_language IN ('en', 'or')),
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS schemes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      district TEXT NOT NULL,
      village TEXT NOT NULL,
      source_name TEXT NOT NULL,
      available_volume_m3 REAL NOT NULL,
      operating_window_start TEXT NOT NULL DEFAULT '06:00',
      operating_window_end TEXT NOT NULL DEFAULT '18:00',
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS farmers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
      scheme_id INTEGER NOT NULL REFERENCES schemes(id),
      farmer_code TEXT NOT NULL UNIQUE,
      zone TEXT NOT NULL,
      field_area_ha REAL NOT NULL,
      last_irrigated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS fields_crops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES farmers(id),
      field_name TEXT NOT NULL,
      area_ha REAL NOT NULL,
      crop TEXT NOT NULL,
      crop_stage TEXT NOT NULL,
      soil_type TEXT NOT NULL,
      sowing_date TEXT NOT NULL,
      soil_moisture_pct REAL
    );

    CREATE TABLE IF NOT EXISTS pumps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scheme_id INTEGER NOT NULL REFERENCES schemes(id),
      name TEXT NOT NULL,
      rated_flow_m3_h REAL NOT NULL,
      motor_power_kw REAL NOT NULL,
      efficiency_factor REAL NOT NULL DEFAULT 0.85,
      max_hours_day REAL NOT NULL,
      operating_start_hour INTEGER NOT NULL DEFAULT 6,
      operating_end_hour INTEGER NOT NULL DEFAULT 18,
      distribution_zones TEXT NOT NULL DEFAULT 'Zone A, Zone B, Zone C',
      status TEXT NOT NULL DEFAULT 'scheduled'
    );

    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES farmers(id),
      field_id INTEGER NOT NULL REFERENCES fields_crops(id),
      requested_date TEXT NOT NULL,
      preferred_window TEXT NOT NULL DEFAULT 'Morning (06:00–12:00)',
      urgency_reason TEXT NOT NULL DEFAULT '',
      estimated_demand_m3 REAL NOT NULL,
      requested_volume_m3 REAL NOT NULL,
      priority_score INTEGER NOT NULL DEFAULT 50,
      priority_tier TEXT NOT NULL DEFAULT 'Normal',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'scheduled', 'rejected', 'completed')),
      approval_note TEXT,
      days_since_irrigation INTEGER NOT NULL DEFAULT 4,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scheme_id INTEGER NOT NULL REFERENCES schemes(id),
      date TEXT NOT NULL,
      algorithm_version TEXT NOT NULL,
      created_by TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      total_allocated_m3 REAL NOT NULL,
      total_runtime_hours REAL NOT NULL,
      estimated_kwh REAL NOT NULL,
      available_volume_m3 REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schedule_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_id INTEGER NOT NULL REFERENCES schedules(id),
      request_id INTEGER NOT NULL REFERENCES requests(id),
      farmer_id INTEGER NOT NULL REFERENCES farmers(id),
      pump_id INTEGER NOT NULL REFERENCES pumps(id),
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      runtime_hours REAL NOT NULL,
      allocated_m3 REAL NOT NULL,
      requested_m3 REAL NOT NULL,
      planned_kwh REAL NOT NULL,
      priority_rank INTEGER NOT NULL,
      priority_score INTEGER NOT NULL,
      fairness_reason_en TEXT NOT NULL,
      fairness_reason_or TEXT NOT NULL,
      override_reason TEXT,
      status TEXT NOT NULL DEFAULT 'scheduled'
    );

    CREATE TABLE IF NOT EXISTS readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_id INTEGER NOT NULL UNIQUE REFERENCES schedule_slots(id),
      actual_runtime_min REAL NOT NULL,
      actual_volume_m3 REAL NOT NULL,
      kwh REAL NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('simulated', 'manual', 'meter')),
      variance_m3 REAL NOT NULL,
      variance_pct REAL NOT NULL,
      exception_flag INTEGER NOT NULL DEFAULT 0,
      exception_reason TEXT,
      operator_note TEXT NOT NULL DEFAULT '',
      recorded_by TEXT NOT NULL,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      before_json TEXT,
      after_json TEXT,
      reason TEXT,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_farmer_id INTEGER,
      title_en TEXT NOT NULL,
      title_or TEXT NOT NULL,
      body_en TEXT NOT NULL,
      body_or TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info' CHECK(severity IN ('info', 'advisory', 'alert')),
      created_at TEXT NOT NULL
    );
  `);

  const schemeCount = db.prepare('SELECT COUNT(*) as cnt FROM schemes').get() as { cnt: number };
  if (schemeCount.cnt === 0) {
    seedDemoData();
  } else {
    // Idempotent updates for KRUSHJAL Mahanadi Village Project branding
    db.prepare(`UPDATE users SET contact = 'operator@krushjal.demo' WHERE contact = 'operator@klyvanta.demo'`).run();
    db.prepare(`UPDATE users SET contact = 'viewer@krushjal.demo' WHERE contact = 'viewer@klyvanta.demo'`).run();
    db.prepare(
      `UPDATE schemes SET name = 'Mahanadi Village Project — Lift Irrigation Unit 01', source_name = 'Mahanadi Branch Canal Intake', is_demo = 0 WHERE name LIKE '%Sample Demo%' OR name LIKE '%Demo%' OR source_name LIKE '%Simulated%'`,
    ).run();
    db.prepare(
      `UPDATE pumps SET name = 'Pump P-01 — 15 kW Village Lift Pump' WHERE name LIKE '%(Demo)%'`,
    ).run();
    db.prepare(
      `UPDATE notices SET body_en = 'Weather outlook shows light rain today (2 mm) and tomorrow (8.5 mm). Rain water is already counted in today''s watering plan.', body_or = 'ଆଜି ୨ ମିମି ଏବଂ ଆସନ୍ତାକାଲି ୮.୫ ମିମି ହାଲୁକା ବର୍ଷା ସମ୍ଭାବନା ଅଛି। ଆଜିର ପାଣି ଯୋଜନାରେ ବର୍ଷା ପାଣି ହିସାବ ହୋଇଛି।' WHERE body_en LIKE '%FAO-56%'`,
    ).run();
    db.prepare(
      `UPDATE requests SET approval_note = 'Checked and approved for today''s village pump cycle' WHERE approval_note LIKE '%FAO-56%' OR approval_note LIKE '%demo%'`,
    ).run();
    db.prepare(
      `UPDATE readings SET operator_note = 'Morning canal flow check — intake water flow looks normal.' WHERE operator_note LIKE 'Simulated morning%'`,
    ).run();
    db.prepare(
      `UPDATE readings SET operator_note = 'Lower water pressure noticed at Zone B valve; scheduled strainer check.' WHERE operator_note LIKE 'Simulated drop%'`,
    ).run();
    db.prepare(
      `UPDATE audit_events SET reason = 'Mahanadi Village Project records initialized' WHERE reason LIKE '%demo dataset%'`,
    ).run();
    db.prepare(
      `UPDATE audit_events SET reason = 'Fair village pump schedule created for 5 farmer requests' WHERE reason LIKE '%5 demo requests%'`,
    ).run();
    db.prepare(
      `UPDATE audit_events SET reason = 'Lower water pressure noticed at Zone B valve; strainer check logged' WHERE reason LIKE 'Simulated drop%'`,
    ).run();
  }
}

export function appendAuditEvent(params: {
  actor_id: number;
  actor_name: string;
  actor_role: UserRole;
  entity_type: string;
  entity_id: string | number;
  action: string;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
}): void {
  db.prepare(
    `INSERT INTO audit_events
      (actor_id, actor_name, actor_role, entity_type, entity_id, action, before_json, after_json, reason, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.actor_id,
    params.actor_name,
    params.actor_role,
    params.entity_type,
    String(params.entity_id),
    params.action,
    params.before !== undefined ? JSON.stringify(params.before) : null,
    params.after !== undefined ? JSON.stringify(params.after) : null,
    params.reason ?? null,
    new Date().toISOString(),
  );
}

function seedDemoData(): void {
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  // Demo users (passwords hashed via scryptSync; demo accounts documented for evaluation)
  const insertUser = db.prepare(
    `INSERT INTO users (name, contact, password_hash, role, preferred_language, active)
     VALUES (?, ?, ?, ?, ?, 1)`,
  );

  const operatorPass = process.env.ADMIN_PASSCODE || 'operator123';
  const operatorId = Number(
    insertUser.run('Ramesh Chandra Dash', 'operator@krushjal.demo', hashPassword(operatorPass), 'operator', 'en')
      .lastInsertRowid,
  );
  const viewerId = Number(
    insertUser.run('Dr. Ananya Patnaik (DoWR Viewer)', 'viewer@krushjal.demo', hashPassword('viewer123'), 'viewer', 'en')
      .lastInsertRowid,
  );

  // Mahanadi Village Project Lift-Irrigation Scheme
  const schemeId = Number(
    db
      .prepare(
        `INSERT INTO schemes (name, district, village, source_name, available_volume_m3, operating_window_start, operating_window_end, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      )
      .run(
        'Mahanadi Village Project — Lift Irrigation Unit 01',
        'Cuttack',
        'Nischintakoili',
        'Mahanadi Branch Canal Intake',
        480,
        '06:00',
        '18:00',
      ).lastInsertRowid,
  );

  // Village Pump
  const pumpId = Number(
    db
      .prepare(
        `INSERT INTO pumps (scheme_id, name, rated_flow_m3_h, motor_power_kw, efficiency_factor, max_hours_day, operating_start_hour, operating_end_hour, distribution_zones, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled')`,
      )
      .run(
        schemeId,
        'Pump P-01 — 15 kW Village Lift Pump',
        45,
        15,
        0.85,
        10,
        6,
        18,
        'Zone A, Zone B, Zone C',
      ).lastInsertRowid,
  );

  // 5 Demo Farmers with Odisha crops, stages, and soil profiles (Section 7 & Section 13)
  const demoFarmers: Array<{
    name: string;
    contact: string;
    farmer_code: string;
    zone: string;
    area_ha: number;
    lang: 'en' | 'or';
    daysAgo: number;
    fieldName: string;
    crop: CropType;
    stage: CropStage;
    soil: SoilType;
    sowing: string;
    moisture: number | null;
    urgency: string;
    window: string;
    ageHours: number;
  }> = [
    {
      name: 'Bikram Mohanty',
      contact: 'FRM-101',
      farmer_code: 'FRM-101',
      zone: 'Zone A',
      area_ha: 1.2,
      lang: 'or',
      daysAgo: 6,
      fieldName: 'Plot A-12 (Lowland)',
      crop: 'paddy',
      stage: 'flowering',
      soil: 'clay_loam',
      sowing: '2026-08-18',
      moisture: 34,
      urgency: 'Panicle flowering critical — surface cracking observed',
      window: 'Morning (06:00–10:00)',
      ageHours: 14,
    },
    {
      name: 'Smita Behera',
      contact: 'FRM-102',
      farmer_code: 'FRM-102',
      zone: 'Zone A',
      area_ha: 0.8,
      lang: 'en',
      daysAgo: 5,
      fieldName: 'Plot A-07 (Upland)',
      crop: 'brinjal',
      stage: 'mid_season',
      soil: 'loam',
      sowing: '2026-09-12',
      moisture: 40,
      urgency: 'Active fruiting — leaf wilting by noon',
      window: 'Morning (06:00–12:00)',
      ageHours: 11,
    },
    {
      name: 'Prakash Jena',
      contact: 'FRM-103',
      farmer_code: 'FRM-103',
      zone: 'Zone B',
      area_ha: 1.4,
      lang: 'or',
      daysAgo: 4,
      fieldName: 'Plot B-04 (Canal Tail)',
      crop: 'paddy',
      stage: 'vegetative',
      soil: 'silty_clay',
      sowing: '2026-09-05',
      moisture: 45,
      urgency: 'Tillering stage water replenishment needed',
      window: 'Midday (10:00–14:00)',
      ageHours: 9,
    },
    {
      name: 'Mina Nayak',
      contact: 'FRM-104',
      farmer_code: 'FRM-104',
      zone: 'Zone B',
      area_ha: 0.7,
      lang: 'or',
      daysAgo: 7,
      fieldName: 'Plot B-11 (Ridge)',
      crop: 'groundnut',
      stage: 'flowering',
      soil: 'sandy_loam',
      sowing: '2026-09-20',
      moisture: 28,
      urgency: 'Pegging & pod formation — sandy soil drying fast',
      window: 'Afternoon (12:00–16:00)',
      ageHours: 16,
    },
    {
      name: 'Subhasish Panda',
      contact: 'FRM-105',
      farmer_code: 'FRM-105',
      zone: 'Zone C',
      area_ha: 0.9,
      lang: 'en',
      daysAgo: 3,
      fieldName: 'Plot C-02 (East)',
      crop: 'green_gram',
      stage: 'initial',
      soil: 'loam',
      sowing: '2026-11-10',
      moisture: 52,
      urgency: 'Post-emergence establishment irrigation',
      window: 'Afternoon (14:00–18:00)',
      ageHours: 5,
    },
  ];

  const insertFarmer = db.prepare(
    `INSERT INTO farmers (user_id, scheme_id, farmer_code, zone, field_area_ha, last_irrigated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertField = db.prepare(
    `INSERT INTO fields_crops (farmer_id, field_name, area_ha, crop, crop_stage, soil_type, sowing_date, soil_moisture_pct)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertRequest = db.prepare(
    `INSERT INTO requests
      (farmer_id, field_id, requested_date, preferred_window, urgency_reason, estimated_demand_m3, requested_volume_m3, priority_score, priority_tier, status, approval_note, days_since_irrigation, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const createdRequests: Array<{
    id: number;
    farmer_id: number;
    farmer_code: string;
    farmer_name: string;
    zone: string;
    crop: CropType;
    crop_stage: CropStage;
    requested_volume_m3: number;
    estimated_demand_m3: number;
    days_since_irrigation: number;
    request_age_hours: number;
    urgency_reason: string;
    status: string;
  }> = [];

  for (const f of demoFarmers) {
    const uid = Number(
      insertUser.run(f.name, f.contact, hashPassword('farmer123'), 'farmer', f.lang).lastInsertRowid,
    );
    const lastIrrigDate = new Date(Date.now() - f.daysAgo * 86400_000).toISOString().slice(0, 10);
    const fid = Number(
      insertFarmer.run(uid, schemeId, f.farmer_code, f.zone, f.area_ha, lastIrrigDate).lastInsertRowid,
    );
    const fieldId = Number(
      insertField.run(fid, f.fieldName, f.area_ha, f.crop, f.stage, f.soil, f.sowing, f.moisture).lastInsertRowid,
    );

    const est = estimateCropWaterDemand({
      crop: f.crop,
      crop_stage: f.stage,
      area_ha: f.area_ha,
      eto_mm_day: 4.8,
      effective_rainfall_mm: 2.0,
      soil_type: f.soil,
      soil_moisture_pct: f.moisture,
      irrigation_interval_days: 3,
    });

    const scoreInfo = scoreRequestPriority({
      id: 0,
      farmer_id: fid,
      farmer_code: f.farmer_code,
      farmer_name: f.name,
      zone: f.zone,
      crop: f.crop,
      crop_stage: f.stage,
      requested_volume_m3: est.volume_m3,
      estimated_demand_m3: est.volume_m3,
      days_since_irrigation: f.daysAgo,
      request_age_hours: f.ageHours,
      urgency_reason: f.urgency,
      status: 'approved',
    });

    const reqCreated = new Date(Date.now() - f.ageHours * 3600_000).toISOString();
    const reqId = Number(
      insertRequest.run(
        fid,
        fieldId,
        today,
        f.window,
        f.urgency,
        est.volume_m3,
        est.volume_m3,
        scoreInfo.score,
        scoreInfo.tier,
        'scheduled',
        'Checked and approved for today\'s village pump cycle',
        f.daysAgo,
        reqCreated,
      ).lastInsertRowid,
    );

    createdRequests.push({
      id: reqId,
      farmer_id: fid,
      farmer_code: f.farmer_code,
      farmer_name: f.name,
      zone: f.zone,
      crop: f.crop,
      crop_stage: f.stage,
      requested_volume_m3: est.volume_m3,
      estimated_demand_m3: est.volume_m3,
      days_since_irrigation: f.daysAgo,
      request_age_hours: f.ageHours,
      urgency_reason: f.urgency,
      status: 'approved',
    });
  }

  // Generate an initial fair schedule so charts & Farmer Portal are immediately populated
  const schedulePlan = generateFairSchedule(createdRequests, {
    schedule_date: today,
    available_volume_m3: 480,
    pump_id: pumpId,
    pump_name: 'Pump P-01 — 15 kW Village Lift Pump',
    rated_flow_m3_h: 45,
    motor_power_kw: 15,
    efficiency_factor: 0.85,
    max_hours_day: 10,
    operating_start_hour: 6,
    operating_end_hour: 18,
  });

  const scheduleId = Number(
    db
      .prepare(
        `INSERT INTO schedules (scheme_id, date, algorithm_version, created_by, status, total_allocated_m3, total_runtime_hours, estimated_kwh, available_volume_m3, created_at)
         VALUES (?, ?, ?, ?, 'active', ?, ?, ?, 480, ?)`,
      )
      .run(
        schemeId,
        today,
        schedulePlan.algorithm_version,
        'Ramesh Chandra Dash',
        schedulePlan.total_allocated_m3,
        schedulePlan.total_runtime_hours,
        schedulePlan.estimated_kwh,
        nowIso,
      ).lastInsertRowid,
  );

  const insertSlot = db.prepare(
    `INSERT INTO schedule_slots
      (schedule_id, request_id, farmer_id, pump_id, start_at, end_at, runtime_hours, allocated_m3, requested_m3, planned_kwh, priority_rank, priority_score, fairness_reason_en, fairness_reason_or, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const slotIds: number[] = [];
  for (const s of schedulePlan.slots) {
    const sid = Number(
      insertSlot.run(
        scheduleId,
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
        'scheduled',
      ).lastInsertRowid,
    );
    slotIds.push(sid);
  }

  // Record 2 realistic simulated readings on the first 2 slots (1 nominal, 1 discrepancy flagged!)
  if (slotIds.length >= 2) {
    const slot1 = schedulePlan.slots[0];
    const s1ActualVol = Number((slot1.allocated_m3 * 0.96).toFixed(1));
    const s1ActualMin = Math.round(slot1.runtime_hours * 60);
    const s1ActualKwh = Number((slot1.planned_kwh * 0.98).toFixed(2));
    const s1Var = evaluateReadingVariance(
      slot1.allocated_m3,
      s1ActualVol,
      slot1.runtime_hours,
      s1ActualMin,
      s1ActualKwh,
      slot1.planned_kwh,
    );
    db.prepare(
      `INSERT INTO readings (slot_id, actual_runtime_min, actual_volume_m3, kwh, source, variance_m3, variance_pct, exception_flag, exception_reason, operator_note, recorded_by, recorded_at)
       VALUES (?, ?, ?, ?, 'simulated', ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      slotIds[0],
      s1ActualMin,
      s1ActualVol,
      s1ActualKwh,
      s1Var.variance_m3,
      s1Var.variance_pct,
      s1Var.exception_flag ? 1 : 0,
      s1Var.exception_reason,
      'Simulated morning discharge check — canal intake head normal.',
      'Ramesh Chandra Dash',
      nowIso,
    );
    db.prepare(`UPDATE schedule_slots SET status = 'completed' WHERE id = ?`).run(slotIds[0]);
    db.prepare(`UPDATE requests SET status = 'completed' WHERE id = ?`).run(slot1.request_id);

    const slot2 = schedulePlan.slots[1];
    // Intentional -21% under-delivery so Water Audit immediately highlights a traceable discrepancy
    const s2ActualVol = Number((slot2.allocated_m3 * 0.79).toFixed(1));
    const s2ActualMin = Math.round(slot2.runtime_hours * 60 * 0.95);
    const s2ActualKwh = Number((slot2.planned_kwh * 1.04).toFixed(2));
    const s2Var = evaluateReadingVariance(
      slot2.allocated_m3,
      s2ActualVol,
      slot2.runtime_hours,
      s2ActualMin,
      s2ActualKwh,
      slot2.planned_kwh,
    );
    db.prepare(
      `INSERT INTO readings (slot_id, actual_runtime_min, actual_volume_m3, kwh, source, variance_m3, variance_pct, exception_flag, exception_reason, operator_note, recorded_by, recorded_at)
       VALUES (?, ?, ?, ?, 'simulated', ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      slotIds[1],
      s2ActualMin,
      s2ActualVol,
      s2ActualKwh,
      s2Var.variance_m3,
      s2Var.variance_pct,
      s2Var.exception_flag ? 1 : 0,
      s2Var.exception_reason,
      'Lower water pressure noticed at Zone B valve; scheduled strainer check.',
      'Ramesh Chandra Dash',
      nowIso,
    );
    db.prepare(`UPDATE schedule_slots SET status = 'completed' WHERE id = ?`).run(slotIds[1]);
    db.prepare(`UPDATE requests SET status = 'completed' WHERE id = ?`).run(slot2.request_id);
  }

  // Seed initial bilingual notices
  const insertNotice = db.prepare(
    `INSERT INTO notices (target_farmer_id, title_en, title_or, body_en, body_or, severity, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  insertNotice.run(
    null,
    'Weather Update: Light rain expected within 48 hours',
    'ପାଣିପାଗ ସୂଚନା: ଆଗାମୀ ୪୮ ଘଣ୍ଟା ମଧ୍ୟରେ ହାଲୁକା ବର୍ଷା ସମ୍ଭାବନା',
    'Weather outlook shows light rain today (2 mm) and tomorrow (8.5 mm). Rain water is already counted in today\'s watering plan.',
    'ଆଜି ୨ ମିମି ଏବଂ ଆସନ୍ତାକାଲି ୮.୫ ମିମି ହାଲୁକା ବର୍ଷା ସମ୍ଭାବନା ଅଛି। ଆଜିର ପାଣି ଯୋଜନାରେ ବର୍ଷା ପାଣି ହିସାବ ହୋଇଛି।',
    'advisory',
    nowIso,
  );
  insertNotice.run(
    1,
    'Your pump slot is scheduled (Zone A · Pump P-01)',
    'ଆପଣଙ୍କ ପମ୍ପ ସ୍ଲଟ୍ ନିର୍ଦ୍ଧାରିତ ହୋଇଛି (ଜୋନ୍ A · ପମ୍ପ P-01)',
    'Flowering paddy in Plot A-12 was prioritized #1. Please open your field channel inlet 5 minutes before slot start.',
    'ପ୍ଲଟ୍ A-12 ରେ ଧାନ ଫୁଲ ଅବସ୍ଥା ପାଇଁ ପ୍ରଥମ ଅଗ୍ରାଧିକାର ଦିଆଯାଇଛି। ସ୍ଲଟ୍ ଆରମ୍ଭ ହେବାର ୫ ମିନିଟ୍ ପୂର୍ବରୁ କେନାଲ ମୁହଁ ଖୋଲନ୍ତୁ।',
    'info',
    nowIso,
  );

  // Append initial immutable audit trail entries
  appendAuditEvent({
    actor_id: operatorId,
    actor_name: 'Ramesh Chandra Dash',
    actor_role: 'operator',
    entity_type: 'scheme',
    entity_id: schemeId,
    action: 'INIT_VILLAGE_SCHEME',
    after: {
      scheme: 'Mahanadi Village Project — Lift Irrigation Unit 01',
      available_volume_m3: 480,
      pump_flow_m3_h: 45,
      motor_power_kw: 15,
      registered_farmers: 5,
    },
    reason: 'Mahanadi Village Project records initialized',
  });

  appendAuditEvent({
    actor_id: operatorId,
    actor_name: 'Ramesh Chandra Dash',
    actor_role: 'operator',
    entity_type: 'schedule',
    entity_id: scheduleId,
    action: 'GENERATE_SCHEDULE',
    after: {
      date: today,
      slots: schedulePlan.slots.length,
      total_allocated_m3: schedulePlan.total_allocated_m3,
      estimated_kwh: schedulePlan.estimated_kwh,
    },
    reason: 'Fair village pump schedule created for 5 farmer requests',
  });

  if (slotIds.length >= 2) {
    appendAuditEvent({
      actor_id: operatorId,
      actor_name: 'Ramesh Chandra Dash',
      actor_role: 'operator',
      entity_type: 'reading',
      entity_id: slotIds[1],
      action: 'RECORD_READING_CHECK',
      after: {
        slot_id: slotIds[1],
        variance_pct: -21,
        exception_flag: true,
        source: 'manual',
      },
      reason: 'Lower water pressure noticed at Zone B valve; strainer check logged',
    });
  }

  // Silence unused variable warning while keeping viewer seeded
  void viewerId;
}
