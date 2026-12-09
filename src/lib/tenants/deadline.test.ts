import { describe, it, expect } from 'vitest';
import { localDeadlineToUtc, resolveTenantTimezone, getCycleDeadlineUtc } from './deadline';

describe('deadline timezone resolution', () => {
  it('uses customTimezone over the country default', () => {
    expect(resolveTenantTimezone({ countryCode: 'MX', customTimezone: 'UTC' })).toBe('UTC');
    expect(resolveTenantTimezone({ countryCode: 'MX', customTimezone: null })).toBe('America/Mexico_City');
    expect(resolveTenantTimezone({ countryCode: 'XX', customTimezone: null })).toBe('UTC');
  });

  it('converts local wall-clock deadlines of incident tenants to the real UTC instant', () => {
    expect(localDeadlineToUtc('2026-03-03T23:59:00', 'America/Mexico_City').toISOString()).toBe('2026-03-04T05:59:00.000Z');
    expect(localDeadlineToUtc('2026-03-04T23:59:00', 'America/Santiago').toISOString()).toBe('2026-03-05T02:59:00.000Z');
    expect(localDeadlineToUtc('2026-02-28T23:59:00', 'Europe/London').toISOString()).toBe('2026-02-28T23:59:00.000Z');
  });

  it('respects explicit UTC or offset suffixes', () => {
    expect(localDeadlineToUtc('2026-03-03T23:59:00Z', 'America/Mexico_City').toISOString()).toBe('2026-03-03T23:59:00.000Z');
    expect(localDeadlineToUtc('2026-03-03T23:59:00-03:00', 'Europe/London').toISOString()).toBe('2026-03-04T02:59:00.000Z');
  });

  it('applies the correct offset after Chile leaves daylight saving time (UTC-3 -> UTC-4)', () => {
    // Chile vuelve a UTC-4 el 5 de abril de 2026
    expect(localDeadlineToUtc('2026-04-10T23:59:00', 'America/Santiago').toISOString()).toBe('2026-04-11T03:59:00.000Z');
  });

  it('applies British Summer Time for UK deadlines after the March clock change', () => {
    expect(
      getCycleDeadlineUtc({ deadlineLocal: '2026-03-31T23:59:00', tenant: { countryCode: 'GB', customTimezone: null } }).toISOString()
    ).toBe('2026-03-31T22:59:00.000Z');
  });

  it('falls back to the country timezone when customTimezone is invalid', () => {
    expect(resolveTenantTimezone({ countryCode: 'MX', customTimezone: 'Mexico/Centr0' })).toBe('America/Mexico_City');
    expect(resolveTenantTimezone({ countryCode: 'XX', customTimezone: 'No/Existe' })).toBe('UTC');
    expect(resolveTenantTimezone({ countryCode: 'CL', customTimezone: '  ' })).toBe('America/Santiago');
    expect(
      getCycleDeadlineUtc({ deadlineLocal: '2026-03-03T23:59:00', tenant: { countryCode: 'MX', customTimezone: 'Mexico/Centr0' } }).toISOString()
    ).toBe('2026-03-04T05:59:00.000Z');
  });
});
