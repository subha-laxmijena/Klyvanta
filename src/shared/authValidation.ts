import type { CropStage, CropType, Language, SoilType } from './types';

export const VALID_CROPS: readonly CropType[] = [
  'paddy',
  'brinjal',
  'groundnut',
  'green_gram',
  'sugarcane',
];

export const VALID_STAGES: readonly CropStage[] = [
  'initial',
  'vegetative',
  'flowering',
  'mid_season',
  'late_season',
];

export const VALID_SOILS: readonly SoilType[] = [
  'clay_loam',
  'silty_clay',
  'loam',
  'sandy_loam',
];

export const VALID_ZONES: readonly string[] = ['Zone A', 'Zone B', 'Zone C'];

export interface RawRegistrationInput {
  name?: unknown;
  contact?: unknown;
  password?: unknown;
  role?: unknown;
  preferred_language?: unknown;
  zone?: unknown;
  area_ha?: unknown;
  crop?: unknown;
  crop_stage?: unknown;
  soil_type?: unknown;
  field_name?: unknown;
}

export interface SanitizedRegistrationInput {
  name: string;
  contact: string;
  password: string;
  role: 'farmer' | 'viewer';
  preferred_language: Language;
  zone: string;
  area_ha: number;
  crop: CropType;
  crop_stage: CropStage;
  soil_type: SoilType;
  field_name: string;
}

export type RegistrationValidationResult =
  | { ok: true; data: SanitizedRegistrationInput }
  | { ok: false; error: string };

/**
 * Pure validation & sanitization for public self-registration.
 * Strictly prevents privilege escalation by permitting only 'farmer' or 'viewer' roles.
 */
export function validateRegistrationInput(
  input: RawRegistrationInput,
): RegistrationValidationResult {
  const cleanName = typeof input.name === 'string' ? input.name.trim() : '';
  const cleanContact = typeof input.contact === 'string' ? input.contact.trim() : '';

  if (cleanName.length < 2 || cleanName.length > 80) {
    return {
      ok: false,
      error: 'Please enter your full name (2 to 80 characters).',
    };
  }

  if (cleanContact.length < 3 || cleanContact.length > 80 || /\s/.test(cleanContact)) {
    return {
      ok: false,
      error: 'Please enter a valid Email, Phone, or Login ID (3 to 80 characters, no spaces).',
    };
  }

  if (typeof input.password !== 'string' || input.password.length < 6 || input.password.length > 128) {
    return {
      ok: false,
      error: 'Password must be between 6 and 128 characters.',
    };
  }

  // Strictly forbid self-registering as privileged 'operator'
  const safeRole: 'farmer' | 'viewer' = input.role === 'viewer' ? 'viewer' : 'farmer';
  const safeLang: Language = input.preferred_language === 'or' ? 'or' : 'en';

  const safeZone =
    typeof input.zone === 'string' && VALID_ZONES.includes(input.zone) ? input.zone : 'Zone A';

  const rawArea = input.area_ha === undefined || input.area_ha === '' ? 1.0 : Number(input.area_ha);
  if (safeRole === 'farmer' && (!Number.isFinite(rawArea) || rawArea < 0.05 || rawArea > 50)) {
    return {
      ok: false,
      error: 'Farm size must be between 0.05 and 50 hectares.',
    };
  }
  const safeArea = Number.isFinite(rawArea) && rawArea >= 0.05 && rawArea <= 50 ? rawArea : 1.0;

  const safeCrop: CropType =
    typeof input.crop === 'string' && VALID_CROPS.includes(input.crop as CropType)
      ? (input.crop as CropType)
      : 'paddy';

  const safeStage: CropStage =
    typeof input.crop_stage === 'string' && VALID_STAGES.includes(input.crop_stage as CropStage)
      ? (input.crop_stage as CropStage)
      : 'vegetative';

  const safeSoil: SoilType =
    typeof input.soil_type === 'string' && VALID_SOILS.includes(input.soil_type as SoilType)
      ? (input.soil_type as SoilType)
      : 'clay_loam';

  const cleanFieldName =
    typeof input.field_name === 'string' && input.field_name.trim().length >= 2
      ? input.field_name.trim().slice(0, 60)
      : `Plot ${safeZone.replace('Zone ', '')}-New`;

  return {
    ok: true,
    data: {
      name: cleanName,
      contact: cleanContact,
      password: input.password,
      role: safeRole,
      preferred_language: safeLang,
      zone: safeZone,
      area_ha: safeArea,
      crop: safeCrop,
      crop_stage: safeStage,
      soil_type: safeSoil,
      field_name: cleanFieldName,
    },
  };
}
