import type {
  CropStage,
  CropType,
  DemandEstimateInput,
  DemandEstimateOutput,
  MlEvaluationResult,
  SchemeKpis,
  SoilType,
} from './types';

// --- 1. Unit conversions ---

export function litersPerMinToM3PerHour(litersPerMin: number): number {
  if (!Number.isFinite(litersPerMin) || litersPerMin < 0) {
    throw new Error('Flow rate in L/min must be a non-negative finite number');
  }
  return Number(((litersPerMin * 60) / 1000).toFixed(3));
}

export function m3PerHourToLitersPerMin(m3PerHour: number): number {
  if (!Number.isFinite(m3PerHour) || m3PerHour < 0) {
    throw new Error('Flow rate in m³/hour must be a non-negative finite number');
  }
  return Number(((m3PerHour * 1000) / 60).toFixed(1));
}

/** 1 mm water depth over 1 hectare (10,000 m²) = 10 m³ */
export function depthMmToVolumeM3(depthMm: number, areaHa: number): number {
  if (!Number.isFinite(depthMm) || depthMm < 0) {
    throw new Error('Depth (mm) must be a non-negative finite number');
  }
  if (!Number.isFinite(areaHa) || areaHa <= 0) {
    throw new Error('Field area (ha) must be greater than zero');
  }
  return Number((depthMm * areaHa * 10).toFixed(2));
}

// --- 2. FAO-56 Crop-Water Demand Estimator (Section 5.1) ---

export const CROP_KC_TABLE: Record<CropType, Record<CropStage, number>> = {
  paddy: {
    initial: 1.05,
    vegetative: 1.15,
    flowering: 1.25,
    mid_season: 1.2,
    late_season: 0.9,
  },
  brinjal: {
    initial: 0.6,
    vegetative: 0.85,
    flowering: 1.05,
    mid_season: 1.05,
    late_season: 0.85,
  },
  groundnut: {
    initial: 0.45,
    vegetative: 0.75,
    flowering: 1.15,
    mid_season: 1.1,
    late_season: 0.65,
  },
  green_gram: {
    initial: 0.4,
    vegetative: 0.75,
    flowering: 1.05,
    mid_season: 1.0,
    late_season: 0.5,
  },
  sugarcane: {
    initial: 0.5,
    vegetative: 0.9,
    flowering: 1.25,
    mid_season: 1.25,
    late_season: 0.75,
  },
};

export const SOIL_USABLE_WATER_MM: Record<SoilType, number> = {
  clay_loam: 6.5,
  silty_clay: 7.0,
  loam: 5.5,
  sandy_loam: 3.5,
};

export const CROP_STAGE_URGENCY_WEIGHT: Record<CropStage, number> = {
  flowering: 34,
  mid_season: 26,
  vegetative: 20,
  initial: 16,
  late_season: 10,
};

export function estimateCropWaterDemand(input: DemandEstimateInput): DemandEstimateOutput {
  const {
    crop,
    crop_stage,
    area_ha,
    eto_mm_day,
    effective_rainfall_mm,
    soil_type,
    soil_moisture_pct,
    irrigation_interval_days = 3,
  } = input;

  if (!Number.isFinite(area_ha) || area_ha <= 0 || area_ha > 50) {
    throw new Error('Field area must be between 0.01 and 50 ha');
  }
  if (!Number.isFinite(eto_mm_day) || eto_mm_day < 0 || eto_mm_day > 15) {
    throw new Error('Reference ETo must be between 0 and 15 mm/day');
  }
  if (!Number.isFinite(effective_rainfall_mm) || effective_rainfall_mm < 0 || effective_rainfall_mm > 300) {
    throw new Error('Effective rainfall must be between 0 and 300 mm');
  }

  const kc = CROP_KC_TABLE[crop]?.[crop_stage] ?? 0.9;
  const etc_mm_day = Number((eto_mm_day * kc).toFixed(2));
  const gross_depth_mm = Number((etc_mm_day * irrigation_interval_days).toFixed(2));

  // Optional soil-moisture input adjusts usable soil-water contribution
  const baseSoilWater = SOIL_USABLE_WATER_MM[soil_type] ?? 5.0;
  const usable_soil_water_mm =
    typeof soil_moisture_pct === 'number' && Number.isFinite(soil_moisture_pct)
      ? Number(Math.max(0, Math.min(18, (soil_moisture_pct / 100) * baseSoilWater * 2.2)).toFixed(2))
      : baseSoilWater;

  // Paddy requires ponding/percolation allowance (~2.0 mm/day on clay loam / silty clay in Odisha)
  const paddy_percolation_mm =
    crop === 'paddy' && crop_stage !== 'late_season'
      ? Number((2.0 * irrigation_interval_days).toFixed(2))
      : 0;

  const rawNetDepth = gross_depth_mm + paddy_percolation_mm - effective_rainfall_mm - usable_soil_water_mm;
  const net_depth_mm = Number(Math.max(0, rawNetDepth).toFixed(2));
  const volume_m3 = depthMmToVolumeM3(net_depth_mm, area_ha);

  const formula_summary =
    paddy_percolation_mm > 0
      ? `ETc = ${eto_mm_day} × ${kc} = ${etc_mm_day} mm/day; Net = max(0, (${etc_mm_day} × ${irrigation_interval_days}d) + ${paddy_percolation_mm}mm paddy percolation − ${effective_rainfall_mm}mm rain − ${usable_soil_water_mm}mm soil) = ${net_depth_mm} mm → ${volume_m3} m³`
      : `ETc = ${eto_mm_day} × ${kc} = ${etc_mm_day} mm/day; Net = max(0, (${etc_mm_day} × ${irrigation_interval_days}d) − ${effective_rainfall_mm}mm rain − ${usable_soil_water_mm}mm soil) = ${net_depth_mm} mm → ${volume_m3} m³`;

  const assumptions = [
    `FAO-56 single-crop coefficient baseline: Kc(${crop}, ${crop_stage}) = ${kc}.`,
    `Reference evapotranspiration ETo = ${eto_mm_day} mm/day over ${irrigation_interval_days}-day irrigation cycle.`,
    `Effective rainfall deduction = ${effective_rainfall_mm} mm (advisory forecast input).`,
    `Usable soil-water contribution = ${usable_soil_water_mm} mm (${soil_type.replace('_', ' ')}${typeof soil_moisture_pct === 'number' ? `, moisture ${soil_moisture_pct}%` : ', nominal moisture'}).`,
    `Area conversion: 1 mm depth × 1 ha = 10 m³ (field area = ${area_ha} ha).`,
  ];

  const paddy_note =
    crop === 'paddy'
      ? 'Paddy rice includes a 2.0 mm/day percolation/ponding allowance during active stages. Local Odisha canal-command calibration is required before field deployment.'
      : null;

  return {
    kc,
    etc_mm_day,
    gross_depth_mm,
    usable_soil_water_mm,
    paddy_percolation_mm,
    net_depth_mm,
    volume_m3,
    formula_summary,
    assumptions,
    paddy_note,
  };
}

// --- 3. Pump Runtime & Energy Estimates (Sections 5.2 & 5.3) ---

export interface PumpRuntimeResult {
  runtime_hours: number;
  runtime_minutes: number;
  exceeds_max_daily_hours: boolean;
  exceeds_operating_window: boolean;
}

export function calculatePumpRuntime(
  allocatedVolumeM3: number,
  ratedFlowM3PerHour: number,
  maxHoursDay = 10,
  windowHours = 12,
): PumpRuntimeResult {
  if (!Number.isFinite(allocatedVolumeM3) || allocatedVolumeM3 < 0) {
    throw new Error('Allocated volume must be non-negative');
  }
  if (!Number.isFinite(ratedFlowM3PerHour) || ratedFlowM3PerHour <= 0) {
    throw new Error('Pump rated flow (m³/hour) must be greater than zero');
  }
  const runtime_hours = Number((allocatedVolumeM3 / ratedFlowM3PerHour).toFixed(2));
  const runtime_minutes = Math.round(runtime_hours * 60);
  return {
    runtime_hours,
    runtime_minutes,
    exceeds_max_daily_hours: runtime_hours > maxHoursDay,
    exceeds_operating_window: runtime_hours > windowHours,
  };
}

export interface EnergyEstimateResult {
  estimated_kwh: number;
  effective_input_kw: number;
  is_rough_estimate: boolean;
  basis_label: string;
}

export function calculateEnergyEstimate(
  motorPowerKw: number,
  runtimeHours: number,
  efficiencyFactor = 0.85,
  hasMeter = false,
): EnergyEstimateResult {
  if (!Number.isFinite(motorPowerKw) || motorPowerKw <= 0) {
    throw new Error('Motor power (kW) must be greater than zero');
  }
  if (!Number.isFinite(runtimeHours) || runtimeHours < 0) {
    throw new Error('Runtime hours must be non-negative');
  }
  const safeEff = Math.max(0.4, Math.min(1.0, efficiencyFactor));
  // If nameplate output kW is given without a meter, divide by efficiency/PF factor to estimate electrical draw
  const effective_input_kw = hasMeter
    ? Number(motorPowerKw.toFixed(2))
    : Number((motorPowerKw / safeEff).toFixed(2));
  const estimated_kwh = Number((effective_input_kw * runtimeHours).toFixed(2));

  return {
    estimated_kwh,
    effective_input_kw,
    is_rough_estimate: !hasMeter,
    basis_label: hasMeter
      ? 'Metered input kW × runtime'
      : `Rough estimate (nameplate ${motorPowerKw} kW ÷ ${safeEff} eff/PF × ${runtimeHours}h — no meter connected)`,
  };
}

// --- 4. Deterministic Explainable Fair Scheduler (Section 5.4) ---

export interface SchedulableRequestInput {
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
}

export interface SchedulerConfigInput {
  schedule_date: string; // YYYY-MM-DD
  available_volume_m3: number;
  pump_id: number;
  pump_name: string;
  rated_flow_m3_h: number;
  motor_power_kw: number;
  efficiency_factor: number;
  max_hours_day: number;
  operating_start_hour: number; // e.g. 6
  operating_end_hour: number;   // e.g. 18
  /** Farmer IDs ordered by previous schedule priority so ties rotate fairly */
  previous_first_farmer_ids?: number[];
}

export interface PlannedSlotOutput {
  request_id: number;
  farmer_id: number;
  farmer_code: string;
  farmer_name: string;
  zone: string;
  crop: CropType;
  crop_stage: CropStage;
  pump_id: number;
  pump_name: string;
  start_at: string; // "06:00"
  end_at: string;   // "07:40"
  start_minutes: number;
  end_minutes: number;
  runtime_hours: number;
  allocated_m3: number;
  requested_m3: number;
  planned_kwh: number;
  priority_rank: number;
  priority_score: number;
  fairness_reason_en: string;
  fairness_reason_or: string;
}

export interface FairScheduleResult {
  algorithm_version: string;
  slots: PlannedSlotOutput[];
  excluded_requests: Array<{ request_id: number; farmer_code: string; reason: string }>;
  total_allocated_m3: number;
  total_runtime_hours: number;
  estimated_kwh: number;
  remaining_source_m3: number;
}

function formatMinutesAsHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function scoreRequestPriority(
  req: SchedulableRequestInput,
  previousFirstFarmerIds: number[] = [],
): { score: number; breakdown: string; tier: 'Critical' | 'High' | 'Normal'; rotationApplied: boolean } {
  const stagePts = CROP_STAGE_URGENCY_WEIGHT[req.crop_stage] ?? 15;
  const gapPts = Math.min(35, Math.max(0, req.days_since_irrigation) * 5);
  const agePts = Math.min(15, Math.round(Math.max(0, req.request_age_hours) * 0.5));
  const urgencyText = (req.urgency_reason || '').toLowerCase();
  const urgencyBonus =
    urgencyText.includes('wilting') ||
    urgencyText.includes('critical') ||
    urgencyText.includes('dry') ||
    urgencyText.includes('flowering') ||
    urgencyText.includes('pod')
      ? 12
      : urgencyText.trim().length > 0
      ? 5
      : 0;

  // Fairness rotation penalty on ties: farmers prioritized first in the previous cycle rotate slightly down
  const prevIndex = previousFirstFarmerIds.indexOf(req.farmer_id);
  const rotationPenalty = prevIndex === 0 ? -4 : prevIndex === 1 ? -2 : 0;

  const score = Math.max(1, Math.min(100, stagePts + gapPts + agePts + urgencyBonus + rotationPenalty));
  const tier: 'Critical' | 'High' | 'Normal' =
    score >= 70 ? 'Critical' : score >= 50 ? 'High' : 'Normal';

  const breakdown = `Stage(${stagePts}) + Gap ${req.days_since_irrigation}d(${gapPts}) + Wait(${agePts})${
    urgencyBonus > 0 ? ` + Urgency(${urgencyBonus})` : ''
  }${rotationPenalty < 0 ? ` + Rotation(${rotationPenalty})` : ''}`;

  return { score, breakdown, tier, rotationApplied: rotationPenalty < 0 };
}

export function generateFairSchedule(
  requests: SchedulableRequestInput[],
  config: SchedulerConfigInput,
): FairScheduleResult {
  const excluded_requests: Array<{ request_id: number; farmer_code: string; reason: string }> = [];
  const eligible: Array<
    SchedulableRequestInput & { score: number; breakdown: string; rotationApplied: boolean }
  > = [];

  // Step 1: Remove invalid / ineligible requests
  for (const r of requests) {
    if (r.status === 'rejected' || r.status === 'completed') {
      excluded_requests.push({
        request_id: r.id,
        farmer_code: r.farmer_code,
        reason: `Status is ${r.status}`,
      });
      continue;
    }
    const targetVol = r.requested_volume_m3 > 0 ? r.requested_volume_m3 : r.estimated_demand_m3;
    if (!Number.isFinite(targetVol) || targetVol <= 0) {
      excluded_requests.push({
        request_id: r.id,
        farmer_code: r.farmer_code,
        reason: 'Requested and estimated demand volume is 0 m³',
      });
      continue;
    }
    const scored = scoreRequestPriority(r, config.previous_first_farmer_ids ?? []);
    eligible.push({
      ...r,
      requested_volume_m3: Number(targetVol.toFixed(1)),
      score: scored.score,
      breakdown: scored.breakdown,
      rotationApplied: scored.rotationApplied,
    });
  }

  // Step 2: Deterministic ranking with tie-break rotation
  const prevOrder = config.previous_first_farmer_ids ?? [];
  eligible.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    // Tie-break: rotate farmers who went earlier in prior schedule to the back
    const aPrev = prevOrder.indexOf(a.farmer_id);
    const bPrev = prevOrder.indexOf(b.farmer_id);
    const aRank = aPrev === -1 ? 999 : aPrev;
    const bRank = bPrev === -1 ? 999 : bPrev;
    if (aRank !== bRank) return bRank - aRank;
    if (b.days_since_irrigation !== a.days_since_irrigation) {
      return b.days_since_irrigation - a.days_since_irrigation;
    }
    return a.id - b.id;
  });

  // Step 3: Allocate within source-volume, daily pump hours, and operating window limits
  const windowTotalHours = Math.max(0, config.operating_end_hour - config.operating_start_hour);
  const maxUsableHours = Math.min(config.max_hours_day, windowTotalHours);
  const maxPumpVolumeByTime = maxUsableHours * config.rated_flow_m3_h;
  const effectiveVolumeCap = Math.min(config.available_volume_m3, maxPumpVolumeByTime);

  const totalEligibleDemand = eligible.reduce((acc, r) => acc + r.requested_volume_m3, 0);
  const isConstrained = totalEligibleDemand > effectiveVolumeCap && eligible.length > 0;

  let remainingVolume = effectiveVolumeCap;
  let remainingHours = maxUsableHours;
  let cursorMinutes = config.operating_start_hour * 60;
  const endWindowMinutes = config.operating_end_hour * 60;
  const changeoverGapMin = 5; // 5-minute valve switching buffer between non-overlapping slots

  const slots: PlannedSlotOutput[] = [];

  for (let idx = 0; idx < eligible.length; idx++) {
    const req = eligible[idx];
    if (remainingVolume < 5 || remainingHours < 0.12 || cursorMinutes >= endWindowMinutes - 10) {
      excluded_requests.push({
        request_id: req.id,
        farmer_code: req.farmer_code,
        reason: 'Deferred: daily source water or pump operating window exhausted',
      });
      continue;
    }

    // Fair proportional ceiling when demand exceeds supply so later farmers still receive a share
    let targetAllocation = req.requested_volume_m3;
    if (isConstrained && idx < eligible.length - 1) {
      const fairShareRatio = Math.max(0.65, Math.min(1.0, effectiveVolumeCap / totalEligibleDemand));
      // Top-priority critical crops get up to 92% of request, others proportional fair share
      const multiplier = req.score >= 75 ? Math.min(1, fairShareRatio + 0.18) : fairShareRatio;
      targetAllocation = Number((req.requested_volume_m3 * multiplier).toFixed(1));
    }

    const maxByRemainingTime = remainingHours * config.rated_flow_m3_h;
    const allocated_m3 = Number(Math.min(targetAllocation, remainingVolume, maxByRemainingTime).toFixed(1));
    if (allocated_m3 <= 0) {
      excluded_requests.push({
        request_id: req.id,
        farmer_code: req.farmer_code,
        reason: 'Insufficient remaining capacity',
      });
      continue;
    }

    const runtime = calculatePumpRuntime(allocated_m3, config.rated_flow_m3_h, config.max_hours_day, windowTotalHours);
    const slotDurationMin = Math.max(10, runtime.runtime_minutes);

    if (cursorMinutes + slotDurationMin > endWindowMinutes) {
      const availMin = endWindowMinutes - cursorMinutes;
      if (availMin < 15) {
        excluded_requests.push({
          request_id: req.id,
          farmer_code: req.farmer_code,
          reason: 'Operating window end reached',
        });
        continue;
      }
      const trimmedHours = Number((availMin / 60).toFixed(2));
      const trimmedVol = Number((trimmedHours * config.rated_flow_m3_h).toFixed(1));
      const trimmedEnergy = calculateEnergyEstimate(
        config.motor_power_kw,
        trimmedHours,
        config.efficiency_factor,
        false,
      );
      const startMin = cursorMinutes;
      const endMin = cursorMinutes + availMin;
      slots.push({
        request_id: req.id,
        farmer_id: req.farmer_id,
        farmer_code: req.farmer_code,
        farmer_name: req.farmer_name,
        zone: req.zone,
        crop: req.crop,
        crop_stage: req.crop_stage,
        pump_id: config.pump_id,
        pump_name: config.pump_name,
        start_at: formatMinutesAsHHMM(startMin),
        end_at: formatMinutesAsHHMM(endMin),
        start_minutes: startMin,
        end_minutes: endMin,
        runtime_hours: trimmedHours,
        allocated_m3: trimmedVol,
        requested_m3: req.requested_volume_m3,
        planned_kwh: trimmedEnergy.estimated_kwh,
        priority_rank: slots.length + 1,
        priority_score: req.score,
        fairness_reason_en: `Rank #${slots.length + 1} (Score ${req.score}: ${req.breakdown}). Partial allocation (${trimmedVol}/${req.requested_volume_m3} m³) due to operating window limit.`,
        fairness_reason_or: `କ୍ରମ #${slots.length + 1} (ସ୍କୋର ${req.score})। କାର୍ଯ୍ୟ ସମୟ ସୀମା ଯୋଗୁଁ ଆଂଶିକ ଆବଣ୍ଟନ (${trimmedVol}/${req.requested_volume_m3} m³)।`,
      });
      remainingVolume = Math.max(0, Number((remainingVolume - trimmedVol).toFixed(1)));
      remainingHours = Math.max(0, Number((remainingHours - trimmedHours).toFixed(2)));
      cursorMinutes = endMin;
      continue;
    }

    const energy = calculateEnergyEstimate(
      config.motor_power_kw,
      runtime.runtime_hours,
      config.efficiency_factor,
      false,
    );

    const startMin = cursorMinutes;
    const endMin = cursorMinutes + slotDurationMin;
    const isPartial = allocated_m3 < req.requested_volume_m3 - 0.5;
    const pct = Math.round((allocated_m3 / req.requested_volume_m3) * 100);

    const fairness_reason_en = isPartial
      ? `Rank #${slots.length + 1} (Score ${req.score}: ${req.breakdown}). Fair-share allocation of ${pct}% (${allocated_m3}/${req.requested_volume_m3} m³) to keep total supply within ${config.available_volume_m3} m³ budget.${req.rotationApplied ? ' Tie-break rotation applied.' : ''}`
      : `Rank #${slots.length + 1} (Score ${req.score}: ${req.breakdown}). Full demand allocated (${allocated_m3} m³) within source and pump limits.${req.rotationApplied ? ' Tie-break rotation applied.' : ''}`;

    const fairness_reason_or = isPartial
      ? `କ୍ରମ #${slots.length + 1} (ସ୍କୋର ${req.score})। ${config.available_volume_m3} m³ ଜଳ ସୀମା ମଧ୍ୟରେ ସମସ୍ତଙ୍କ ପାଇଁ ନ୍ୟାୟସଙ୍ଗତ ${pct}% (${allocated_m3}/${req.requested_volume_m3} m³) ଆବଣ୍ଟନ।`
      : `କ୍ରମ #${slots.length + 1} (ସ୍କୋର ${req.score})। ଫସଲ ଅବସ୍ଥା ଓ ଜଳସେଚନ ବ୍ୟବଧାନ ଆଧାରରେ ସମ୍ପୂର୍ଣ୍ଣ ${allocated_m3} m³ ଜଳ ଆବଣ୍ଟିତ।`;

    slots.push({
      request_id: req.id,
      farmer_id: req.farmer_id,
      farmer_code: req.farmer_code,
      farmer_name: req.farmer_name,
      zone: req.zone,
      crop: req.crop,
      crop_stage: req.crop_stage,
      pump_id: config.pump_id,
      pump_name: config.pump_name,
      start_at: formatMinutesAsHHMM(startMin),
      end_at: formatMinutesAsHHMM(endMin),
      start_minutes: startMin,
      end_minutes: endMin,
      runtime_hours: runtime.runtime_hours,
      allocated_m3,
      requested_m3: req.requested_volume_m3,
      planned_kwh: energy.estimated_kwh,
      priority_rank: slots.length + 1,
      priority_score: req.score,
      fairness_reason_en,
      fairness_reason_or,
    });

    remainingVolume = Math.max(0, Number((remainingVolume - allocated_m3).toFixed(1)));
    remainingHours = Math.max(0, Number((remainingHours - runtime.runtime_hours).toFixed(2)));
    cursorMinutes = endMin + changeoverGapMin;
  }

  const total_allocated_m3 = Number(slots.reduce((s, x) => s + x.allocated_m3, 0).toFixed(1));
  const total_runtime_hours = Number(slots.reduce((s, x) => s + x.runtime_hours, 0).toFixed(2));
  const estimated_kwh = Number(slots.reduce((s, x) => s + x.planned_kwh, 0).toFixed(2));

  return {
    algorithm_version: 'klyvanta-fair-heuristic-v1.0',
    slots,
    excluded_requests,
    total_allocated_m3,
    total_runtime_hours,
    estimated_kwh,
    remaining_source_m3: Number(Math.max(0, config.available_volume_m3 - total_allocated_m3).toFixed(1)),
  };
}

// --- 5. Water & Energy Audit Variance Calculator ---

export interface VarianceEvaluation {
  variance_m3: number;
  variance_pct: number;
  runtime_variance_pct: number;
  specific_energy_kwh_per_m3: number;
  exception_flag: boolean;
  exception_reason: string | null;
}

export function evaluateReadingVariance(
  plannedM3: number,
  actualM3: number,
  plannedRuntimeHours: number,
  actualRuntimeMin: number,
  actualKwh: number,
  plannedKwh: number,
): VarianceEvaluation {
  const variance_m3 = Number((actualM3 - plannedM3).toFixed(2));
  const variance_pct =
    plannedM3 > 0 ? Number((((actualM3 - plannedM3) / plannedM3) * 100).toFixed(1)) : 0;

  const plannedMin = plannedRuntimeHours * 60;
  const runtime_variance_pct =
    plannedMin > 0 ? Number((((actualRuntimeMin - plannedMin) / plannedMin) * 100).toFixed(1)) : 0;

  const specific_energy_kwh_per_m3 =
    actualM3 > 0 ? Number((actualKwh / actualM3).toFixed(3)) : 0;
  const plannedSpecificEnergy = plannedM3 > 0 ? plannedKwh / plannedM3 : 0.4;

  const reasons: string[] = [];
  if (Math.abs(variance_pct) > 15) {
    reasons.push(
      variance_pct < 0
        ? `Under-delivery of ${Math.abs(variance_pct)}% (${Math.abs(variance_m3)} m³ short — check canal head/line loss)`
        : `Over-delivery of +${variance_pct}% (+${variance_m3} m³ above allocation)`,
    );
  }
  if (Math.abs(runtime_variance_pct) > 20) {
    reasons.push(`Runtime deviation of ${runtime_variance_pct > 0 ? '+' : ''}${runtime_variance_pct}%`);
  }
  if (actualM3 > 0 && specific_energy_kwh_per_m3 > plannedSpecificEnergy * 1.25) {
    reasons.push(
      `High specific energy (${specific_energy_kwh_per_m3} kWh/m³ vs planned ${plannedSpecificEnergy.toFixed(3)} kWh/m³ — possible pump cavitation or voltage drop)`,
    );
  }

  return {
    variance_m3,
    variance_pct,
    runtime_variance_pct,
    specific_energy_kwh_per_m3,
    exception_flag: reasons.length > 0,
    exception_reason: reasons.length > 0 ? reasons.join('; ') : null,
  };
}

export function computeSchemeKpis(
  slots: Array<{
    allocated_m3: number;
    requested_m3: number;
    planned_kwh: number;
    reading?: {
      actual_volume_m3: number;
      kwh: number;
      exception_flag: boolean;
    } | null;
  }>,
  avgWaitHours: number,
): SchemeKpis {
  const total_planned_m3 = Number(slots.reduce((s, x) => s + x.allocated_m3, 0).toFixed(1));
  const totalRequested = slots.reduce((s, x) => s + x.requested_m3, 0);
  const total_planned_kwh = Number(slots.reduce((s, x) => s + x.planned_kwh, 0).toFixed(2));

  const recordedSlots = slots.filter((s) => s.reading != null);
  const total_actual_m3 = Number(
    recordedSlots.reduce((s, x) => s + (x.reading?.actual_volume_m3 ?? 0), 0).toFixed(1),
  );
  const total_actual_kwh = Number(
    recordedSlots.reduce((s, x) => s + (x.reading?.kwh ?? 0), 0).toFixed(2),
  );
  const plannedForRecorded = recordedSlots.reduce((s, x) => s + x.allocated_m3, 0);
  const exception_count = recordedSlots.filter((s) => s.reading?.exception_flag).length;

  const allocation_fulfilment_pct =
    totalRequested > 0 ? Number(((total_planned_m3 / totalRequested) * 100).toFixed(1)) : 0;

  const schedule_adherence_pct =
    recordedSlots.length > 0
      ? Number((((recordedSlots.length - exception_count) / recordedSlots.length) * 100).toFixed(1))
      : 100;

  const planned_vs_actual_variance_pct =
    plannedForRecorded > 0
      ? Number((((total_actual_m3 - plannedForRecorded) / plannedForRecorded) * 100).toFixed(1))
      : 0;

  const kwh_per_m3 =
    total_actual_m3 > 0
      ? Number((total_actual_kwh / total_actual_m3).toFixed(3))
      : total_planned_m3 > 0
      ? Number((total_planned_kwh / total_planned_m3).toFixed(3))
      : 0;

  return {
    schedule_adherence_pct,
    allocation_fulfilment_pct,
    planned_vs_actual_variance_pct,
    kwh_per_m3,
    avg_wait_hours: Number(avgWaitHours.toFixed(1)),
    total_planned_m3,
    total_actual_m3,
    total_planned_kwh,
    total_actual_kwh,
    exception_count,
  };
}

// --- 6. Transparent ML Pipeline Demonstration on Clearly Marked Synthetic Data (Section 5.5) ---

interface SyntheticRow {
  dayIndex: number;
  dateLabel: string;
  areaHa: number;
  kc: number;
  eto: number;
  rainMm: number;
  daysSince: number;
  ruleBaselineM3: number;
  observedSyntheticM3: number;
}

/** Deterministic PRNG (Mulberry32) so synthetic ML demo is reproducible across runs */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DecisionStump {
  featureIndex: number;
  threshold: number;
  leftVal: number;
  rightVal: number;
}

/** Lightweight Gradient Boosted Decision Stumps regressor trained purely on train split */
function trainGradientBoostedStumps(
  X: number[][],
  y: number[],
  nEstimators = 18,
  learningRate = 0.22,
): { initMean: number; stumps: DecisionStump[]; featureGains: number[] } {
  const n = y.length;
  const initMean = y.reduce((a, b) => a + b, 0) / n;
  const preds = new Array(n).fill(initMean);
  const stumps: DecisionStump[] = [];
  const numFeatures = X[0].length;
  const featureGains = new Array(numFeatures).fill(0);

  for (let m = 0; m < nEstimators; m++) {
    const residuals = y.map((yi, i) => yi - preds[i]);
    let bestStump: DecisionStump = { featureIndex: 0, threshold: 0, leftVal: 0, rightVal: 0 };
    let bestLoss = Number.POSITIVE_INFINITY;
    const baseLoss = residuals.reduce((s, r) => s + r * r, 0);

    for (let f = 0; f < numFeatures; f++) {
      const vals = Array.from(new Set(X.map((row) => row[f]))).sort((a, b) => a - b);
      for (let t = 0; t < vals.length - 1; t++) {
        const threshold = (vals[t] + vals[t + 1]) / 2;
        let leftSum = 0;
        let leftCount = 0;
        let rightSum = 0;
        let rightCount = 0;
        for (let i = 0; i < n; i++) {
          if (X[i][f] <= threshold) {
            leftSum += residuals[i];
            leftCount++;
          } else {
            rightSum += residuals[i];
            rightCount++;
          }
        }
        if (leftCount === 0 || rightCount === 0) continue;
        const leftVal = leftSum / leftCount;
        const rightVal = rightSum / rightCount;
        let loss = 0;
        for (let i = 0; i < n; i++) {
          const predR = X[i][f] <= threshold ? leftVal : rightVal;
          const diff = residuals[i] - predR;
          loss += diff * diff;
        }
        if (loss < bestLoss) {
          bestLoss = loss;
          bestStump = { featureIndex: f, threshold, leftVal, rightVal };
        }
      }
    }

    stumps.push(bestStump);
    featureGains[bestStump.featureIndex] += Math.max(0, baseLoss - bestLoss);
    for (let i = 0; i < n; i++) {
      const step = X[i][bestStump.featureIndex] <= bestStump.threshold ? bestStump.leftVal : bestStump.rightVal;
      preds[i] += learningRate * step;
    }
  }

  return { initMean, stumps, featureGains };
}

function predictStumps(
  model: { initMean: number; stumps: DecisionStump[] },
  row: number[],
  learningRate = 0.22,
): number {
  let pred = model.initMean;
  for (const s of model.stumps) {
    pred += learningRate * (row[s.featureIndex] <= s.threshold ? s.leftVal : s.rightVal);
  }
  return Math.max(0, Number(pred.toFixed(1)));
}

function calcMetrics(actual: number[], predicted: number[]): { mae: number; rmse: number; r2: number } {
  const n = actual.length;
  const mean = actual.reduce((a, b) => a + b, 0) / n;
  let absErr = 0;
  let sqErr = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const err = predicted[i] - actual[i];
    absErr += Math.abs(err);
    sqErr += err * err;
    ssTot += (actual[i] - mean) ** 2;
  }
  return {
    mae: Number((absErr / n).toFixed(2)),
    rmse: Number(Math.sqrt(sqErr / n).toFixed(2)),
    r2: ssTot > 0 ? Number((1 - sqErr / ssTot).toFixed(3)) : 0,
  };
}

export function runSyntheticMlEvaluation(): MlEvaluationResult {
  const rand = mulberry32(202603);
  const rows: SyntheticRow[] = [];
  const crops: CropType[] = ['paddy', 'brinjal', 'groundnut', 'green_gram', 'paddy'];
  const stages: CropStage[] = ['initial', 'vegetative', 'flowering', 'mid_season', 'late_season'];

  for (let d = 1; d <= 60; d++) {
    const crop = crops[d % crops.length];
    const stage = stages[Math.min(4, Math.floor((d - 1) / 12))];
    const areaHa = Number((0.6 + rand() * 1.1).toFixed(2));
    const eto = Number((4.0 + Math.sin(d / 6) * 0.9 + (rand() - 0.5) * 0.6).toFixed(2));
    const rainMm = rand() < 0.28 ? Number((4 + rand() * 12).toFixed(1)) : 0;
    const daysSince = 2 + Math.floor(rand() * 6);
    const est = estimateCropWaterDemand({
      crop,
      crop_stage: stage,
      area_ha: areaHa,
      eto_mm_day: eto,
      effective_rainfall_mm: rainMm,
      soil_type: 'clay_loam',
      irrigation_interval_days: 3,
    });
    // Synthetic field-demand signal includes mild conveyance loss & irrigation-gap effect + small noise
    const conveyanceFactor = 1.06 + (daysSince - 3) * 0.025;
    const noise = (rand() - 0.5) * 8.0;
    const observedSyntheticM3 = Number(Math.max(0, est.volume_m3 * conveyanceFactor + noise).toFixed(1));

    const month = d <= 30 ? 'Oct' : 'Nov';
    const dayOfMonth = d <= 30 ? d : d - 30;
    rows.push({
      dayIndex: d,
      dateLabel: `${month} ${String(dayOfMonth).padStart(2, '0')}`,
      areaHa,
      kc: est.kc,
      eto,
      rainMm,
      daysSince,
      ruleBaselineM3: est.volume_m3,
      observedSyntheticM3,
    });
  }

  // Strict time-based split: Days 1–45 train, Days 46–60 test (no random leakage)
  const trainRows = rows.slice(0, 45);
  const testRows = rows.slice(45);

  const toFeatures = (r: SyntheticRow) => [r.areaHa, r.kc, r.eto, r.rainMm, r.daysSince, r.ruleBaselineM3];
  const XTrain = trainRows.map(toFeatures);
  const yTrain = trainRows.map((r) => r.observedSyntheticM3);

  const gbrModel = trainGradientBoostedStumps(XTrain, yTrain, 20, 0.22);

  const testActual = testRows.map((r) => r.observedSyntheticM3);
  const testRulePred = testRows.map((r) => r.ruleBaselineM3);
  const testMlPred = testRows.map((r) => predictStumps(gbrModel, toFeatures(r), 0.22));

  const ruleMetrics = calcMetrics(testActual, testRulePred);
  const mlMetrics = calcMetrics(testActual, testMlPred);

  const featureLabels = [
    'Field Area (ha)',
    'Crop Stage Kc',
    'Reference ETo (mm/day)',
    'Effective Rainfall (mm)',
    'Days Since Irrigation',
    'FAO-56 Baseline (m³)',
  ];
  const totalGain = gbrModel.featureGains.reduce((a, b) => a + b, 0) || 1;
  const feature_importance = featureLabels
    .map((feature, i) => ({
      feature,
      weight_pct: Number(((gbrModel.featureGains[i] / totalGain) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.weight_pct - a.weight_pct);

  return {
    dataset_label: 'SYNTHETIC 60-DAY DEMO DATASET (NOT MEASURED ODISHA SCHEME DATA)',
    is_synthetic: true,
    disclaimer_en:
      'Per Section 5.5 of the KRUSHJAL plan, this Gradient Boosted Regressor is demonstrated strictly on clearly marked synthetic data using a time-based train/test split (Days 1–45 train, Days 46–60 test). Production scheduling relies on the transparent FAO-56 rule-based baseline until labelled field data is collected with permission.',
    disclaimer_or:
      'ଏହି ML ମଡେଲ୍ କେବଳ ଚିହ୍ନିତ କୃତ୍ରିମ (Synthetic) ଡାଟା ଉପରେ ସମୟ-ଆଧାରିତ ବିଭାଜନ ସହିତ ପ୍ରଦର୍ଶିତ ହୋଇଛି। କ୍ଷେତ୍ର ଡାଟା ସଂଗ୍ରହ ନ ହେବା ପର୍ଯ୍ୟନ୍ତ ପାରଦର୍ଶୀ FAO-56 ନିୟମ-ଆଧାରିତ ଗଣନା ବ୍ୟବହୃତ ହୁଏ।',
    total_samples: rows.length,
    train_samples: trainRows.length,
    test_samples: testRows.length,
    split_method: 'Chronological Time-Based Split (First 45 days Train / Final 15 days Test)',
    models: [
      {
        name: 'FAO-56 Rule-Based Baseline',
        mae_m3: ruleMetrics.mae,
        rmse_m3: ruleMetrics.rmse,
        r2: ruleMetrics.r2,
        notes: 'Transparent physics-based baseline (active in production scheduler)',
      },
      {
        name: 'Gradient Boosted Regressor (Synthetic Demo)',
        mae_m3: mlMetrics.mae,
        rmse_m3: mlMetrics.rmse,
        r2: mlMetrics.r2,
        notes: '20 boosted decision stumps trained on Days 1–45 synthetic records',
      },
    ],
    feature_importance,
    test_series: testRows.map((r, idx) => ({
      day_index: r.dayIndex,
      date_label: r.dateLabel,
      observed_synthetic_m3: r.observedSyntheticM3,
      rule_baseline_m3: r.ruleBaselineM3,
      ml_gbr_m3: testMlPred[idx],
    })),
  };
}

// --- 7. Live IoT Pump Safety Simulator & Weekly Fixed-Timer vs Klyvanta Savings Audit ---

export function evaluatePumpSafetySimulation(
  input: import('./types').PumpSafetySimInput,
): import('./types').PumpSafetySimOutput {
  const moisture = Math.min(100, Math.max(0, Math.round(Number(input.moisture) || 0)));
  const motorTemp = Math.min(120, Math.max(0, Math.round(Number(input.motor_temp) || 0)));
  const cropStage: import('./types').SimulatorCropStage =
    input.crop_stage === 'vegetative' || input.crop_stage === 'harvest' ? input.crop_stage : 'flowering';
  const rain = Boolean(input.rain);

  const stageLabelEn: Record<import('./types').SimulatorCropStage, string> = {
    vegetative: 'Growing Leaves (Vegetative)',
    flowering: 'Flowering (High Water Need)',
    harvest: 'Near Harvest',
  };
  const stageLabelOr: Record<import('./types').SimulatorCropStage, string> = {
    vegetative: 'ଗଛ ବଢ଼ୁଥିବା ଅବସ୍ଥା',
    flowering: 'ଫୁଲ/ଦାନା ଅବସ୍ଥା (ଅଧିକ ପାଣି ଦରକାର)',
    harvest: 'ଅମଳ ନିକଟ ଅବସ୍ଥା',
  };

  if (motorTemp >= 75) {
    return {
      pump_action: 'EMERGENCY STOP',
      status_tone: 'danger',
      message_en: `ALERT: Pump motor is overheating (${motorTemp}°C, above 75°C safe limit)! Switch off the pump immediately and call a technician to prevent motor burnout.`,
      message_or: `ସତର୍କତା: ପମ୍ପ ମୋଟର ଅତ୍ୟଧିକ ଗରମ ହୋଇଯାଇଛି (${motorTemp}°C)! ମୋଟର ପୋଡ଼ିବାରୁ ରକ୍ଷା ପାଇବାକୁ ତୁରନ୍ତ ପମ୍ପ ବନ୍ଦ କରନ୍ତୁ ଓ ମେକାନିକ୍‌ଙ୍କୁ ଡାକନ୍ତୁ।`,
      duration_min: 0,
      water_saved_l: 4500,
      money_saved_inr: 320,
      is_simulated_demo: true,
    };
  }

  if (rain) {
    return {
      pump_action: 'KEEP OFF',
      status_tone: 'info',
      message_en:
        'Rain is expected in the weather forecast! No need to run the pump right now — saving both canal water and electricity.',
      message_or:
        'ପାଣିପାଗ ପୂର୍ବାନୁମାନ ଅନୁଯାୟୀ ବର୍ଷା ହେବାର ସମ୍ଭାବନା ଅଛି! ବର୍ତ୍ତମାନ ପମ୍ପ ଚଲାଇବା ଦରକାର ନାହିଁ — ପାଣି ଓ ବିଜୁଳି ଉଭୟ ବଞ୍ଚୁଛି।',
      duration_min: 0,
      water_saved_l: 6000,
      money_saved_inr: 450,
      is_simulated_demo: true,
    };
  }

  if (moisture < 40) {
    const duration = cropStage === 'flowering' ? 90 : 60;
    return {
      pump_action: 'TURN ON',
      status_tone: 'success',
      message_en: `Soil is dry (${moisture}% moisture). For the ${stageLabelEn[cropStage]} stage, advise operator to run the pump for ${duration} minutes.`,
      message_or: `ମାଟି ଶୁଖିଲା ଅଛି (${moisture}% ଆର୍ଦ୍ରତା)। ${stageLabelOr[cropStage]} ପାଇଁ ପମ୍ପକୁ ${duration} ମିନିଟ୍ ଚଲାଇବାକୁ ପରାମର୍ଶ ଦିଆଯାଉଛି।`,
      duration_min: duration,
      water_saved_l: 1200,
      money_saved_inr: 110,
      is_simulated_demo: true,
    };
  }

  return {
    pump_action: 'KEEP OFF',
    status_tone: 'neutral',
    message_en: `Soil already has enough moisture (${moisture}%). No watering is needed right now — keeping the pump off saves power and prevents waterlogging.`,
    message_or: `ମାଟିରେ ଯଥେଷ୍ଟ ଆର୍ଦ୍ରତା ଅଛି (${moisture}%)। ବର୍ତ୍ତମାନ ପାଣି ଦେବା ଦରକାର ନାହିଁ — ପମ୍ପ ବନ୍ଦ ରଖିଲେ ବିଜୁଳି ଓ ପାଣି ବଞ୍ଚିବ।`,
    duration_min: 0,
    water_saved_l: 5000,
    money_saved_inr: 380,
    is_simulated_demo: true,
  };
}

export function getWeeklyTimerVsKlyvantaAudit(
  tariffInrPerKwh = 7,
): import('./types').WeeklySavingsAuditSummary {
  const days: import('./types').WeeklySavingsAuditPoint[] = [
    { day: 'Mon', fixed_timer_kwh: 45, klyvanta_kwh: 30, saved_kwh: 15, note_en: 'Crop-tuned run', note_or: 'ଫସଲ ଅନୁସାରେ ସମୟ' },
    { day: 'Tue', fixed_timer_kwh: 45, klyvanta_kwh: 28, saved_kwh: 17, note_en: 'Moisture-adjusted', note_or: 'ଆର୍ଦ୍ରତା ଅନୁସାରେ କମ୍' },
    { day: 'Wed', fixed_timer_kwh: 45, klyvanta_kwh: 0, saved_kwh: 45, note_en: 'Rain skip (0 kWh)', note_or: 'ବର୍ଷା ଯୋଗୁଁ ବନ୍ଦ' },
    { day: 'Thu', fixed_timer_kwh: 45, klyvanta_kwh: 32, saved_kwh: 13, note_en: 'Flowering priority', note_or: 'ଫୁଲ ଅବସ୍ଥା ପ୍ରାଥମିକତା' },
    { day: 'Fri', fixed_timer_kwh: 45, klyvanta_kwh: 25, saved_kwh: 20, note_en: 'Optimal soil moisture', note_or: 'ସଠିକ୍ ମାଟି ଆର୍ଦ୍ରତା' },
    { day: 'Sat', fixed_timer_kwh: 45, klyvanta_kwh: 0, saved_kwh: 45, note_en: 'Rain skip (0 kWh)', note_or: 'ବର୍ଷା ଯୋଗୁଁ ବନ୍ଦ' },
    { day: 'Sun', fixed_timer_kwh: 45, klyvanta_kwh: 29, saved_kwh: 16, note_en: 'Fair rotation turn', note_or: 'ନ୍ୟାୟସଙ୍ଗତ ପାଳି' },
  ];

  const total_fixed_kwh = days.reduce((s, d) => s + d.fixed_timer_kwh, 0);
  const total_klyvanta_kwh = days.reduce((s, d) => s + d.klyvanta_kwh, 0);
  const total_saved_kwh = total_fixed_kwh - total_klyvanta_kwh;
  const savings_pct =
    total_fixed_kwh > 0 ? Number(((total_saved_kwh / total_fixed_kwh) * 100).toFixed(1)) : 0;
  const est_weekly_money_saved_inr = Math.round(total_saved_kwh * tariffInrPerKwh);

  return {
    days,
    total_fixed_kwh,
    total_klyvanta_kwh,
    total_saved_kwh,
    savings_pct,
    est_weekly_money_saved_inr,
    tariff_inr_per_kwh: tariffInrPerKwh,
    is_demo_benchmark: true,
  };
}

