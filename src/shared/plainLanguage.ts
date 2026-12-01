import type { CropStage, CropType, Language } from './types';

/**
 * Strips markdown stars (*, **), headings (#), backticks (`), and complicated formatting
 * so chatbot answers always display in clean, easy-to-read plain language.
 */
export function stripMarkdownToPlainText(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      let cleaned = line.trimEnd();
      // Remove heading hashes like "### Title"
      cleaned = cleaned.replace(/^\s*#{1,6}\s+/, '');
      // Convert leading bullet stars/dashes ("* item" or "- item") into a clean dash or dot-free line
      cleaned = cleaned.replace(/^\s*[\*\-•]\s+/, '• ');
      // Remove bold/italic stars and underscores
      cleaned = cleaned.replace(/\*\*/g, '').replace(/\*/g, '');
      cleaned = cleaned.replace(/__/g, '');
      // Remove backticks
      cleaned = cleaned.replace(/`/g, '');
      return cleaned;
    });

  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const CROP_PLAIN: Record<Language, Record<CropType, string>> = {
  en: {
    paddy: 'Paddy Rice',
    brinjal: 'Brinjal and Vegetables',
    groundnut: 'Groundnut',
    green_gram: 'Green Gram',
    sugarcane: 'Sugarcane',
  },
  or: {
    paddy: 'ଧାନ',
    brinjal: 'ବାଇଗଣ ଓ ପନିପରିବା',
    groundnut: 'ଚିନାବାଦାମ',
    green_gram: 'ମୁଗ',
    sugarcane: 'ଆଖୁ',
  },
};

const STAGE_PLAIN: Record<Language, Record<CropStage, string>> = {
  en: {
    initial: 'just planted',
    vegetative: 'growing leaves',
    flowering: 'flowering',
    mid_season: 'bearing fruit',
    late_season: 'nearly ready for harvest',
  },
  or: {
    initial: 'ନୂଆ ଲଗାଯାଇଛି',
    vegetative: 'ଗଛ ବଢ଼ୁଛି',
    flowering: 'ଫୁଲ ଅବସ୍ଥାରେ ଅଛି',
    mid_season: 'ଫଳ ଧରିଛି',
    late_season: 'ପାଚିବାକୁ ବସିଛି',
  },
};

export function buildFriendlyWaterSummary(params: {
  language: Language;
  crop: CropType;
  cropStage: CropStage;
  areaHa: number;
  rainMm: number;
  volumeM3: number;
  pumpHours: string;
}): string {
  const { language, crop, cropStage, areaHa, rainMm, volumeM3, pumpHours } = params;
  const roundedVol = Math.round(volumeM3);
  const cropName = CROP_PLAIN[language][crop];
  const stageName = STAGE_PLAIN[language][cropStage];

  if (language === 'or') {
    const rainNote =
      rainMm > 0
        ? `ନିକଟରେ ହୋଇଥିବା ${rainMm} ମିମି ବର୍ଷା ଏବଂ ମାଟିର ଆର୍ଦ୍ରତାକୁ ବାଦ୍ ଦିଆଯାଇଛି।`
        : 'ବର୍ତ୍ତମାନ ବର୍ଷା ନ ଥିବାରୁ ଫସଲ ପାଇଁ ପୂରା ପାଣି ହିସାବ କରାଯାଇଛି।';
    return `ଆପଣଙ୍କ ${areaHa} ହେକ୍ଟର ${cropName} ଜମି (${stageName}) ପାଇଁ ପ୍ରାୟ ${roundedVol} m³ ପାଣି ଦରକାର, ଯାହା ପମ୍ପରେ ପ୍ରାୟ ${pumpHours} ଘଣ୍ଟା ଲାଗିବ। ${rainNote}`;
  }

  const rainNote =
    rainMm > 0
      ? `We already counted your ${rainMm} mm of recent rain and soil moisture so no extra water is wasted.`
      : 'Since there has been no recent rain, this covers the full watering need for your crop.';

  return `Your ${areaHa} hectare ${cropName} field (${stageName}) needs about ${roundedVol} m³ of water, which takes around ${pumpHours} hours on the village pump. ${rainNote}`;
}
