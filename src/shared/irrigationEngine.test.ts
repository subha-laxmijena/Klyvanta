import test from 'node:test';
import assert from 'node:assert/strict';
import {
  litersPerMinToM3PerHour,
  m3PerHourToLitersPerMin,
  depthMmToVolumeM3,
  estimateCropWaterDemand,
  calculatePumpRuntime,
  calculateEnergyEstimate,
  generateFairSchedule,
  evaluateReadingVariance,
  runSyntheticMlEvaluation,
  evaluatePumpSafetySimulation,
  getWeeklyTimerVsKlyvantaAudit,
} from './irrigationEngine';

test('unit conversions between L/min, m3/h and mm*ha to m3 are exact', () => {
  assert.equal(litersPerMinToM3PerHour(750), 45);
  assert.equal(m3PerHourToLitersPerMin(45), 750);
  assert.equal(depthMmToVolumeM3(15, 1.2), 180);
  assert.throws(() => depthMmToVolumeM3(-1, 1));
  assert.throws(() => depthMmToVolumeM3(10, 0));
});

test('FAO-56 crop water demand calculates ETc, net depth, volume, and paddy percolation transparently', () => {
  const paddy = estimateCropWaterDemand({
    crop: 'paddy',
    crop_stage: 'flowering',
    area_ha: 1.0,
    eto_mm_day: 5.0,
    effective_rainfall_mm: 5.0,
    soil_type: 'clay_loam',
    irrigation_interval_days: 3,
  });
  // ETc = 5 * 1.25 = 6.25 mm/day -> 3d = 18.75 + 6mm percolation - 5mm rain - 6.5mm soil = 13.25 mm -> 132.5 m3
  assert.equal(paddy.kc, 1.25);
  assert.equal(paddy.etc_mm_day, 6.25);
  assert.equal(paddy.paddy_percolation_mm, 6);
  assert.equal(paddy.net_depth_mm, 13.25);
  assert.equal(paddy.volume_m3, 132.5);
  assert.ok(paddy.paddy_note !== null);

  // Heavy rainfall clamps net irrigation depth to 0
  const rainy = estimateCropWaterDemand({
    crop: 'brinjal',
    crop_stage: 'initial',
    area_ha: 0.8,
    eto_mm_day: 4.0,
    effective_rainfall_mm: 30.0,
    soil_type: 'loam',
    irrigation_interval_days: 3,
  });
  assert.equal(rainy.net_depth_mm, 0);
  assert.equal(rainy.volume_m3, 0);
});

test('pump runtime and energy estimate validate units and label rough unmetered estimates', () => {
  const runtime = calculatePumpRuntime(90, 45, 10, 12);
  assert.equal(runtime.runtime_hours, 2);
  assert.equal(runtime.runtime_minutes, 120);
  assert.equal(runtime.exceeds_max_daily_hours, false);
  assert.throws(() => calculatePumpRuntime(90, 0));

  const roughEnergy = calculateEnergyEstimate(15, 2, 0.85, false);
  assert.equal(roughEnergy.is_rough_estimate, true);
  assert.equal(roughEnergy.effective_input_kw, 17.65);
  assert.equal(roughEnergy.estimated_kwh, 35.3);

  const meteredEnergy = calculateEnergyEstimate(15, 2, 0.85, true);
  assert.equal(meteredEnergy.is_rough_estimate, false);
  assert.equal(meteredEnergy.estimated_kwh, 30);
});

test('fair scheduler produces non-overlapping slots within source volume and pump-hour limits', () => {
  const result = generateFairSchedule(
    [
      {
        id: 1,
        farmer_id: 1,
        farmer_code: 'FRM-101',
        farmer_name: 'Bikram',
        zone: 'Zone A',
        crop: 'paddy',
        crop_stage: 'flowering',
        requested_volume_m3: 140,
        estimated_demand_m3: 140,
        days_since_irrigation: 6,
        request_age_hours: 12,
        urgency_reason: 'Flowering critical dry cracks',
        status: 'approved',
      },
      {
        id: 2,
        farmer_id: 2,
        farmer_code: 'FRM-102',
        farmer_name: 'Smita',
        zone: 'Zone A',
        crop: 'brinjal',
        crop_stage: 'mid_season',
        requested_volume_m3: 90,
        estimated_demand_m3: 90,
        days_since_irrigation: 5,
        request_age_hours: 10,
        urgency_reason: 'Fruiting stage',
        status: 'approved',
      },
      {
        id: 3,
        farmer_id: 3,
        farmer_code: 'FRM-103',
        farmer_name: 'Prakash',
        zone: 'Zone B',
        crop: 'paddy',
        crop_stage: 'vegetative',
        requested_volume_m3: 160,
        estimated_demand_m3: 160,
        days_since_irrigation: 4,
        request_age_hours: 8,
        urgency_reason: '',
        status: 'approved',
      },
      {
        id: 4,
        farmer_id: 4,
        farmer_code: 'FRM-104',
        farmer_name: 'Rejected',
        zone: 'Zone C',
        crop: 'groundnut',
        crop_stage: 'initial',
        requested_volume_m3: 50,
        estimated_demand_m3: 50,
        days_since_irrigation: 2,
        request_age_hours: 2,
        urgency_reason: '',
        status: 'rejected',
      },
    ],
    {
      schedule_date: '2026-11-29',
      available_volume_m3: 300,
      pump_id: 1,
      pump_name: 'Pump P-01',
      rated_flow_m3_h: 45,
      motor_power_kw: 15,
      efficiency_factor: 0.85,
      max_hours_day: 10,
      operating_start_hour: 6,
      operating_end_hour: 18,
    },
  );

  // Rejected request excluded
  assert.equal(result.excluded_requests.length, 1);
  assert.equal(result.excluded_requests[0].farmer_code, 'FRM-104');

  // Strictly within source volume & max daily hours
  assert.ok(result.total_allocated_m3 <= 300);
  assert.ok(result.total_runtime_hours <= 10);

  // Strictly non-overlapping slots
  for (let i = 1; i < result.slots.length; i++) {
    assert.ok(
      result.slots[i].start_minutes >= result.slots[i - 1].end_minutes,
      'Slots must never overlap on the same pump',
    );
  }

  // Highest urgency flowering paddy ranked #1
  assert.equal(result.slots[0].farmer_code, 'FRM-101');
  assert.ok(result.slots[0].fairness_reason_en.includes('Rank #1'));
});

test('fair scheduler rotates tie-breaks to avoid repeatedly favouring same farmer', () => {
  const tiedRequests = [
    {
      id: 10,
      farmer_id: 1,
      farmer_code: 'FRM-101',
      farmer_name: 'Farmer A',
      zone: 'Zone A',
      crop: 'brinjal' as const,
      crop_stage: 'mid_season' as const,
      requested_volume_m3: 60,
      estimated_demand_m3: 60,
      days_since_irrigation: 4,
      request_age_hours: 6,
      urgency_reason: '',
      status: 'approved',
    },
    {
      id: 11,
      farmer_id: 2,
      farmer_code: 'FRM-102',
      farmer_name: 'Farmer B',
      zone: 'Zone B',
      crop: 'brinjal' as const,
      crop_stage: 'mid_season' as const,
      requested_volume_m3: 60,
      estimated_demand_m3: 60,
      days_since_irrigation: 4,
      request_age_hours: 6,
      urgency_reason: '',
      status: 'approved',
    },
  ];

  const scheduleAfterA = generateFairSchedule(tiedRequests, {
    schedule_date: '2026-11-29',
    available_volume_m3: 480,
    pump_id: 1,
    pump_name: 'Pump P-01',
    rated_flow_m3_h: 45,
    motor_power_kw: 15,
    efficiency_factor: 0.85,
    max_hours_day: 10,
    operating_start_hour: 6,
    operating_end_hour: 18,
    previous_first_farmer_ids: [1],
  });

  // Farmer 2 goes first because Farmer 1 had first slot previously
  assert.equal(scheduleAfterA.slots[0].farmer_id, 2);
});

test('audit variance flags discrepancies beyond +-15% volume or anomalous specific energy', () => {
  const nominal = evaluateReadingVariance(100, 96, 2.22, 130, 38, 39.2);
  assert.equal(nominal.exception_flag, false);
  assert.equal(nominal.variance_pct, -4);

  const discrepancy = evaluateReadingVariance(100, 74, 2.22, 130, 42, 39.2);
  assert.equal(discrepancy.exception_flag, true);
  assert.equal(discrepancy.variance_pct, -26);
  assert.ok(discrepancy.exception_reason?.includes('Under-delivery'));
});

test('synthetic ML evaluation runs time-based split and marks dataset synthetic', () => {
  const ml = runSyntheticMlEvaluation();
  assert.equal(ml.is_synthetic, true);
  assert.equal(ml.train_samples, 45);
  assert.equal(ml.test_samples, 15);
  assert.equal(ml.test_series.length, 15);
  assert.equal(ml.models.length, 2);
  assert.ok(ml.models[0].mae_m3 >= 0 && ml.models[1].mae_m3 >= 0);
});

test('live IoT pump safety simulator evaluates overheat, rain skip, dry soil, and sufficient moisture accurately', () => {
  const overheat = evaluatePumpSafetySimulation({
    moisture: 25,
    motor_temp: 80,
    crop_stage: 'flowering',
    rain: false,
  });
  assert.equal(overheat.pump_action, 'EMERGENCY STOP');
  assert.equal(overheat.status_tone, 'danger');
  assert.equal(overheat.duration_min, 0);
  assert.equal(overheat.water_saved_l, 4500);
  assert.equal(overheat.money_saved_inr, 320);

  const rainSkip = evaluatePumpSafetySimulation({
    moisture: 20,
    motor_temp: 48,
    crop_stage: 'flowering',
    rain: true,
  });
  assert.equal(rainSkip.pump_action, 'KEEP OFF');
  assert.equal(rainSkip.status_tone, 'info');
  assert.equal(rainSkip.water_saved_l, 6000);
  assert.equal(rainSkip.money_saved_inr, 450);

  const dryFlowering = evaluatePumpSafetySimulation({
    moisture: 35,
    motor_temp: 48,
    crop_stage: 'flowering',
    rain: false,
  });
  assert.equal(dryFlowering.pump_action, 'TURN ON');
  assert.equal(dryFlowering.duration_min, 90);
  assert.equal(dryFlowering.water_saved_l, 1200);
  assert.equal(dryFlowering.money_saved_inr, 110);

  const dryVeg = evaluatePumpSafetySimulation({
    moisture: 30,
    motor_temp: 45,
    crop_stage: 'vegetative',
    rain: false,
  });
  assert.equal(dryVeg.pump_action, 'TURN ON');
  assert.equal(dryVeg.duration_min, 60);

  const moist = evaluatePumpSafetySimulation({
    moisture: 55,
    motor_temp: 45,
    crop_stage: 'flowering',
    rain: false,
  });
  assert.equal(moist.pump_action, 'KEEP OFF');
  assert.equal(moist.status_tone, 'neutral');
  assert.equal(moist.water_saved_l, 5000);
});

test('weekly fixed timer vs Klyvanta audit computes exact energy savings', () => {
  const audit = getWeeklyTimerVsKlyvantaAudit(7);
  assert.equal(audit.days.length, 7);
  assert.equal(audit.total_fixed_kwh, 315);
  assert.equal(audit.total_klyvanta_kwh, 144);
  assert.equal(audit.total_saved_kwh, 171);
  assert.equal(audit.savings_pct, 54.3);
  assert.equal(audit.est_weekly_money_saved_inr, 1197);
});

