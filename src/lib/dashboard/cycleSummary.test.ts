import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../db/prisma';
import { buildCycleSummary } from './cycleSummary';

describe('cycleSummary', () => {
  beforeEach(() => {
    prisma.$reset();
  });

  it('calculates positive remaining hours on active Chilean cycle summary', async () => {
    await prisma.tenant.create({
      data: {
        id: 't-cl-sum',
        name: 'Minera Andina Sur',
        countryCode: 'CL',
        customTimezone: null,
      },
    });

    await prisma.evaluationCycle.create({
      data: {
        id: 'c-cl-sum',
        tenantId: 't-cl-sum',
        title: 'Desempeno Q1 2026',
        status: 'OPEN',
        deadlineLocal: '2026-03-04T23:59:00',
      },
    });

    const refDate = new Date('2026-03-05T00:59:00Z');
    const summary = await buildCycleSummary('c-cl-sum', refDate);

    expect(summary.status).toBe('OPEN');
    expect(summary.remainingHours).toBe(2);
  });

  it('returns zero remaining hours for already closed evaluation cycles', async () => {
    await prisma.tenant.create({
      data: {
        id: 't-cl-closed',
        name: 'Minera Andina Sur',
        countryCode: 'CL',
        customTimezone: null,
      },
    });

    await prisma.evaluationCycle.create({
      data: {
        id: 'c-cl-closed',
        tenantId: 't-cl-closed',
        title: 'Cierre Definitivo 2025',
        status: 'CLOSED',
        deadlineLocal: '2026-03-01T23:59:00',
      },
    });

    const refDate = new Date('2026-03-02T10:00:00Z');
    const summary = await buildCycleSummary('c-cl-closed', refDate);

    expect(summary.status).toBe('CLOSED');
    expect(summary.remainingHours).toBe(0);
  });

  it('shows remaining hours at 21:00 Santiago time on deadline day (issue #45)', async () => {
    await prisma.tenant.create({
      data: { id: 't-cl-45', name: 'Minera Andina Sur', countryCode: 'CL', customTimezone: null },
    });
    await prisma.evaluationCycle.create({
      data: { id: 'c-cl-45', tenantId: 't-cl-45', title: 'Desempeno Q1 2026', status: 'OPEN', deadlineLocal: '2026-03-04T23:59:00' },
    });

    // 21:00 en Santiago (UTC-3) = 00:00Z del 5 de marzo; faltan 2h59m
    const summary = await buildCycleSummary('c-cl-45', new Date('2026-03-05T00:00:00Z'));
    expect(summary.remainingHours).toBe(2);
    expect(summary.remainingHours).toBeGreaterThan(0);
  });
});
