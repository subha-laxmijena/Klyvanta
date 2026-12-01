import test from 'node:test';
import assert from 'node:assert/strict';
import { stripMarkdownToPlainText, buildFriendlyWaterSummary } from './plainLanguage';

test('stripMarkdownToPlainText removes all stars, headings, and backticks cleanly', () => {
  const messy = '### **Pump Timing**\n* Turn on `Pump P-01` at **06:00 AM**\n* Close gate at *08:00 AM*\n';
  const clean = stripMarkdownToPlainText(messy);
  assert.equal(clean.includes('*'), false);
  assert.equal(clean.includes('#'), false);
  assert.equal(clean.includes('`'), false);
  assert.equal(clean.includes('Pump Timing'), true);
  assert.equal(clean.includes('06:00 AM'), true);
});

test('buildFriendlyWaterSummary produces plain everyday English and Odia without math formulas', () => {
  const en = buildFriendlyWaterSummary({
    language: 'en',
    crop: 'paddy',
    cropStage: 'flowering',
    areaHa: 1.2,
    rainMm: 2,
    volumeM3: 169.68,
    pumpHours: '3.8',
  });
  assert.equal(en.includes('ETc'), false);
  assert.equal(en.includes('max('), false);
  assert.equal(en.includes('170 m³'), true);
  assert.equal(en.includes('3.8 hours'), true);

  const or = buildFriendlyWaterSummary({
    language: 'or',
    crop: 'paddy',
    cropStage: 'flowering',
    areaHa: 1.2,
    rainMm: 0,
    volumeM3: 150,
    pumpHours: '3.3',
  });
  assert.equal(or.includes('ଧାନ'), true);
  assert.equal(or.includes('150 m³'), true);
});
