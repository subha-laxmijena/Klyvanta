import type {
  AuthUser,
  DashboardPayload,
  DemandEstimateInput,
  DemandEstimateOutput,
  FarmerRecord,
  IrrigationRequestRecord,
  Language,
  MlEvaluationResult,
  PumpSafetySimInput,
  PumpSafetySimOutput,
  ScheduleRecord,
  WeatherAdvisory,
  WeeklySavingsAuditSummary,
} from '../shared/types';

// Bearer token held strictly in JS memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: string }).error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export const api = {
  login: (contact: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ contact, password }),
    }),

  register: (payload: {
    name: string;
    contact: string;
    password: string;
    role: 'farmer' | 'viewer';
    preferred_language: Language;
    zone?: string;
    area_ha?: number;
    crop?: string;
    soil_type?: string;
    field_name?: string;
  }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: (contact: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ contact }),
    }),

  recoverPassword: (contact: string, new_password: string) =>
    apiFetch<{ message: string }>('/api/auth/recover', {
      method: 'POST',
      body: JSON.stringify({ contact, new_password }),
    }),

  getDashboard: (schemeId = 1) => apiFetch<DashboardPayload>(`/api/schemes/${schemeId}/dashboard`),

  updateSchemeConfig: (
    schemeId: number,
    payload: {
      available_volume_m3: number;
      rated_flow_m3_h: number;
      motor_power_kw: number;
      efficiency_factor: number;
      max_hours_day: number;
      operating_start_hour: number;
      operating_end_hour: number;
      distribution_zones: string;
    },
  ) =>
    apiFetch(`/api/schemes/${schemeId}/config`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getFarmers: () => apiFetch<{ farmers: FarmerRecord[] }>('/api/farmers'),

  createFarmer: (payload: Record<string, unknown>) =>
    apiFetch<{ id: number; farmer_code: string }>('/api/farmers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getFarmerMe: () =>
    apiFetch<{
      farmer: FarmerRecord;
      scheme: DashboardPayload['scheme'];
      requests: IrrigationRequestRecord[];
      my_slots: ScheduleRecord['slots'];
      schedule_date: string | null;
      notices: DashboardPayload['notices'];
      weather: WeatherAdvisory;
    }>('/api/farmers/me'),

  estimateDemand: (input: DemandEstimateInput) =>
    apiFetch<DemandEstimateOutput>('/api/demand/estimate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getRequests: (status?: string) =>
    apiFetch<{ requests: IrrigationRequestRecord[] }>(
      `/api/requests${status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''}`,
    ),

  createRequest: (payload: {
    field_id: number;
    requested_date: string;
    preferred_window: string;
    urgency_reason: string;
    requested_volume_m3?: number;
    days_since_irrigation?: number;
  }) =>
    apiFetch<{ id: number; estimated_demand: DemandEstimateOutput }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRequestStatus: (id: number, status: 'approved' | 'rejected' | 'pending', approval_note: string) =>
    apiFetch(`/api/requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, approval_note }),
    }),

  generateSchedule: (scheme_id = 1, date?: string) =>
    apiFetch<{
      schedule: ScheduleRecord;
      excluded_requests: Array<{ request_id: number; farmer_code: string; reason: string }>;
    }>('/api/schedules/generate', {
      method: 'POST',
      body: JSON.stringify({ scheme_id, date }),
    }),

  getLatestSchedule: (schemeId = 1) =>
    apiFetch<{ schedule: ScheduleRecord | null }>(`/api/schedules/latest/${schemeId}`),

  overrideSlot: (slotId: number, allocated_m3: number, reason: string) =>
    apiFetch<{ schedule: ScheduleRecord }>(`/api/slots/${slotId}/override`, {
      method: 'PATCH',
      body: JSON.stringify({ allocated_m3, reason }),
    }),

  recordReading: (
    slotId: number,
    payload: {
      actual_runtime_min: number;
      actual_volume_m3: number;
      kwh: number;
      source: 'simulated' | 'manual' | 'meter';
      operator_note: string;
    },
  ) =>
    apiFetch<{ schedule: ScheduleRecord }>(`/api/slots/${slotId}/readings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAudits: (schemeId = 1) =>
    apiFetch<{
      scheme_id: number;
      schedule_id: number | null;
      schedule_date: string | null;
      kpis: DashboardPayload['kpis'];
      readings_comparison: Array<{
        slot_id: number;
        priority_rank: number;
        farmer_code: string;
        farmer_name: string;
        zone: string;
        crop: string;
        start_at: string;
        end_at: string;
        planned_m3: number;
        actual_m3: number | null;
        planned_runtime_min: number;
        actual_runtime_min: number | null;
        planned_kwh: number;
        actual_kwh: number | null;
        variance_m3: number | null;
        variance_pct: number | null;
        source: string | null;
        exception_flag: boolean;
        exception_reason: string | null;
        operator_note: string;
        recorded_at: string | null;
      }>;
      audit_events: Array<{
        id: number;
        actor_id: number;
        actor_name: string;
        actor_role: string;
        entity_type: string;
        entity_id: string;
        action: string;
        before_json: string | null;
        after_json: string | null;
        reason: string | null;
        timestamp: string;
      }>;
    }>(`/api/audits/${schemeId}`),

  getWeather: (location = 'cuttack', forceRefresh = false) =>
    apiFetch<WeatherAdvisory>(
      `/api/weather?location=${encodeURIComponent(location)}${forceRefresh ? '&refresh=1' : ''}`,
    ),

  getMlEvaluation: () => apiFetch<MlEvaluationResult>('/api/ml/evaluation'),

  analyzePumpSimulator: (input: PumpSafetySimInput) =>
    apiFetch<PumpSafetySimOutput>('/api/simulator/analyze', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getWeeklySavingsAudit: () =>
    apiFetch<WeeklySavingsAuditSummary>('/api/simulator/weekly-savings'),

  queryCopilot: (question: string, language: Language) =>
    apiFetch<{ answer: string; citations: string[]; scope_note: string }>('/api/copilot/query', {
      method: 'POST',
      body: JSON.stringify({ question, language }),
    }),
};
