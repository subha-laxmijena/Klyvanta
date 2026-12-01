import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRegistrationInput } from './authValidation';

test('accepts valid farmer registration and applies sanitized defaults', () => {
  const res = validateRegistrationInput({
    name: '  Subham Jena  ',
    contact: ' subham@village.in ',
    password: 'secret123',
    role: 'farmer',
    preferred_language: 'or',
    zone: 'Zone B',
    area_ha: 1.5,
    crop: 'brinjal',
    soil_type: 'loam',
    field_name: 'Plot B-09',
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.name, 'Subham Jena');
    assert.equal(res.data.contact, 'subham@village.in');
    assert.equal(res.data.role, 'farmer');
    assert.equal(res.data.preferred_language, 'or');
    assert.equal(res.data.zone, 'Zone B');
    assert.equal(res.data.area_ha, 1.5);
    assert.equal(res.data.crop, 'brinjal');
    assert.equal(res.data.soil_type, 'loam');
    assert.equal(res.data.field_name, 'Plot B-09');
  }
});

test('strictly blocks privilege escalation to operator role', () => {
  const res = validateRegistrationInput({
    name: 'Sneaky User',
    contact: 'sneaky@test.in',
    password: 'password123',
    role: 'operator',
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.role, 'farmer');
  }
});

test('allows viewer role without requiring farm size validation failure', () => {
  const res = validateRegistrationInput({
    name: 'District Officer',
    contact: 'officer@odisha.gov',
    password: 'password123',
    role: 'viewer',
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.role, 'viewer');
  }
});

test('rejects short name, whitespace contact, short password, and out-of-range farm size', () => {
  assert.equal(
    validateRegistrationInput({ name: 'A', contact: 'user1', password: 'password123' }).ok,
    false,
  );
  assert.equal(
    validateRegistrationInput({ name: 'Valid Name', contact: 'bad contact', password: 'password123' }).ok,
    false,
  );
  assert.equal(
    validateRegistrationInput({ name: 'Valid Name', contact: 'valid@test.in', password: '123' }).ok,
    false,
  );
  assert.equal(
    validateRegistrationInput({
      name: 'Valid Name',
      contact: 'valid@test.in',
      password: 'password123',
      role: 'farmer',
      area_ha: 99,
    }).ok,
    false,
  );
});
