export type UserRole = 'farmer' | 'operator' | 'viewer';
export type Language = 'en' | 'or';

export type CropType = 'paddy' | 'brinjal' | 'groundnut' | 'green_gram' | 'sugarcane';
export type CropStage = 'initial' | 'vegetative' | 'flowering' | 'mid_season' | 'late_season';
export type SoilType = 'clay_loam' | 'silty_clay' | 'loam' | 'sandy_loam';

export type RequestStatus = 'pending' | 'approved' | 'scheduled' | 'rejected' | 'completed';
export type ReadingSource = 'simulated' | 'manual' | 'meter';

export interface AuthUser {
  id: number;
  name: string;
  contact: string;
  role: UserRole;
  preferred_language: Language;
  farmer_id?: number | null;
  farmer_code?: string | null;
}

export interface Scheme {
  id: number;
  name: string;
  district: string;
  village: string;
  source_name: string;
  available_volume_m3: number;
  operating_window_start: string; // "06:00"
  operating_window_end: string;   // "18:00"
  is_demo: boolean;
}

export interface Pump {
  id: number;
  scheme_id: number;
  name: string;
  rated_flow_m3_h: number;
  motor_power_kw: number;
  efficiency_factor: number;
  max_hours_day: number;
  operating_start_hour: number;
  operating_end_hour: number;
  distribution_zones: string;
  status: 'standby' | 'scheduled' | 'maintenance';
}

export interface FieldCrop {
  id: number;
  farmer_id: number;
  field_name: string;
  area_ha: number;
  crop: CropType;
  crop_stage: CropStage;
  soil_type: SoilType;
  sowing_date: string;
  soil_moisture_pct: number | null;
}

export interface FarmerRecord {
  id: number;
  user_id: number;
  scheme_id: number;
  farmer_code: string;
  name: string;
  contact: string | null;
  zone: string;
  field_area_ha: number;
  preferred_language: Language;
  last_irrigated_at: string;
  fields: FieldCrop[];
}

export interface IrrigationRequestRecord {
  id: number;
  farmer_id: number;
  farmer_code: string;
  farmer_name: string;
  zone: string;
  field_id: number;
  field_name: string;
  area_ha: number;
  crop: CropType;
  crop_stage: CropStage;
  soil_type: SoilType;
  requested_date: string;
  preferred_window: string;
  urgency_reason: string;
  estimated_demand_m3: number;
  requested_volume_m3: number;
  priority_score: number;
  priority_tier: 'Critical' | 'High' | 'Normal';
  status: RequestStatus;
  approval_note: string | null;
  days_since_irrigation: number;
  created_at: string;
}

export interface ReadingRecord {
  id: number;
  slot_id: number;
  actual_runtime_min: number;
  actual_volume_m3: number;
  kwh: number;
  source: ReadingSource;
  variance_m3: number;
  variance_pct: number;
  exception_flag: boolean;
  exception_reason: string | null;
  operator_note: string;
  recorded_by: string;
  recorded_at: string;
}

export interface ScheduleSlotRecord {
  id: number;
  schedule_id: number;
  request_id: number;
  farmer_id: number;
  farmer_code: string;
  farmer_name: string;
  zone: string;
  crop: CropType;
  crop_stage: CropStage;
  pump_id: number;
  pump_name: string;
  start_at: string;
  end_at: string;
  runtime_hours: number;
  allocated_m3: number;
  requested_m3: number;
  planned_kwh: number;
  priority_rank: number;
  priority_score: number;
  fairness_reason_en: string;
  fairness_reason_or: string;
  override_reason: string | null;
  status: 'scheduled' | 'completed' | 'overridden';
  reading?: ReadingRecord | null;
}

export interface ScheduleRecord {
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
  slots: ScheduleSlotRecord[];
}

export interface AuditEventRecord {
  id: number;
  actor_id: number;
  actor_name: string;
  actor_role: UserRole;
  entity_type: string;
  entity_id: string;
  action: string;
  before_json: string | null;
  after_json: string | null;
  reason: string | null;
  timestamp: string;
}

export interface NoticeRecord {
  id: number;
  target_farmer_id: number | null;
  title_en: string;
  title_or: string;
  body_en: string;
  body_or: string;
  severity: 'info' | 'advisory' | 'alert';
  created_at: string;
}

export interface WeatherAdvisory {
  location: string;
  source: string;
  fetched_at: string;
  is_advisory: true;
  is_live?: boolean;
  temperature_c: number;
  humidity_pct: number;
  eto_mm_day: number;
  expected_rain_24h_mm: number;
  effective_rainfall_mm: number;
  rain_probability_pct: number;
  precipitation_3day_total_mm?: number;
  advisory_en: string;
  advisory_or: string;
  daily_forecast: Array<{
    day: string;
    date_iso?: string;
    rain_mm: number;
    rain_probability_pct?: number;
    eto_mm: number;
    temp_max_c: number;
    condition_en: string;
    condition_or: string;
    irrigation_action_en?: string;
    irrigation_action_or?: string;
  }>;
}

export interface DemandEstimateInput {
  crop: CropType;
  crop_stage: CropStage;
  area_ha: number;
  eto_mm_day: number;
  effective_rainfall_mm: number;
  soil_type: SoilType;
  soil_moisture_pct?: number | null;
  irrigation_interval_days?: number;
}

export interface DemandEstimateOutput {
  kc: number;
  etc_mm_day: number;
  gross_depth_mm: number;
  usable_soil_water_mm: number;
  paddy_percolation_mm: number;
  net_depth_mm: number;
  volume_m3: number;
  formula_summary: string;
  assumptions: string[];
  paddy_note: string | null;
}

export interface SchemeKpis {
  schedule_adherence_pct: number;
  allocation_fulfilment_pct: number;
  planned_vs_actual_variance_pct: number;
  kwh_per_m3: number;
  avg_wait_hours: number;
  total_planned_m3: number;
  total_actual_m3: number;
  total_planned_kwh: number;
  total_actual_kwh: number;
  exception_count: number;
}

export interface MlEvaluationResult {
  dataset_label: string;
  is_synthetic: true;
  disclaimer_en: string;
  disclaimer_or: string;
  total_samples: number;
  train_samples: number;
  test_samples: number;
  split_method: string;
  models: Array<{
    name: string;
    mae_m3: number;
    rmse_m3: number;
    r2: number;
    notes: string;
  }>;
  feature_importance: Array<{
    feature: string;
    weight_pct: number;
  }>;
  test_series: Array<{
    day_index: number;
    date_label: string;
    observed_synthetic_m3: number;
    rule_baseline_m3: number;
    ml_gbr_m3: number;
  }>;
}

export interface DashboardPayload {
  scheme: Scheme;
  pump: Pump;
  weather: WeatherAdvisory;
  kpis: SchemeKpis;
  latest_schedule: ScheduleRecord | null;
  requests_summary: {
    total: number;
    pending: number;
    approved: number;
    scheduled: number;
    completed: number;
  };
  notices: NoticeRecord[];
  farmers_count: number;
  recent_exceptions: Array<{
    slot_id: number;
    farmer_code: string;
    farmer_name: string;
    planned_m3: number;
    actual_m3: number;
    variance_pct: number;
    exception_reason: string;
    operator_note: string;
    recorded_at: string;
  }>;
}

export type SimulatorCropStage = 'vegetative' | 'flowering' | 'harvest';

export interface PumpSafetySimInput {
  moisture: number;
  motor_temp: number;
  crop_stage: SimulatorCropStage;
  rain: boolean;
}

export interface PumpSafetySimOutput {
  pump_action: 'EMERGENCY STOP' | 'TURN ON' | 'KEEP OFF';
  status_tone: 'danger' | 'info' | 'success' | 'neutral';
  message_en: string;
  message_or: string;
  duration_min: number;
  water_saved_l: number;
  money_saved_inr: number;
  is_simulated_demo: true;
}

export interface WeeklySavingsAuditPoint {
  day: string;
  fixed_timer_kwh: number;
  klyvanta_kwh: number;
  saved_kwh: number;
  note_en: string;
  note_or: string;
}

export interface WeeklySavingsAuditSummary {
  days: WeeklySavingsAuditPoint[];
  total_fixed_kwh: number;
  total_klyvanta_kwh: number;
  total_saved_kwh: number;
  savings_pct: number;
  est_weekly_money_saved_inr: number;
  tariff_inr_per_kwh: number;
  is_demo_benchmark: true;
}

