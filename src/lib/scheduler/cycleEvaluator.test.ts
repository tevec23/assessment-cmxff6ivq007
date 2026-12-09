import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../db/prisma';
import { evaluateDueCycles } from './cycleEvaluator';

describe('cycleEvaluator', () => {
  beforeEach(() => {
    prisma.$reset();
  });

  it('keeps active Mexican and Chilean evaluation cycles in OPEN status', async () => {
    await prisma.tenant.create({
      data: {
        id: 't-mx-1',
        name: 'Grupo Textil Bajio',
        countryCode: 'MX',
        customTimezone: null,
      },
    });
    await prisma.tenant.create({
      data: {
        id: 't-cl-1',
        name: 'Minera Andina Sur',
        countryCode: 'CL',
        customTimezone: null,
      },
    });

    await prisma.evaluationCycle.create({
      data: {
        id: 'c-mx-1',
        tenantId: 't-mx-1',
        title: 'Evaluacion Anual 2025',
        status: 'OPEN',
        deadlineLocal: '2026-03-03T23:59:00',
      },
    });
    await prisma.evaluationCycle.create({
      data: {
        id: 'c-cl-1',
        tenantId: 't-cl-1',
        title: 'Desempeno Q1 2026',
        status: 'OPEN',
        deadlineLocal: '2026-03-03T23:59:00',
      },
    });

    const refDate = new Date('2026-03-04T01:30:00Z');
    await evaluateDueCycles(refDate);

    const mxCycle = await prisma.evaluationCycle.findUnique({ where: { id: 'c-mx-1' } });
    const clCycle = await prisma.evaluationCycle.findUnique({ where: { id: 'c-cl-1' } });

    expect(mxCycle?.status).toBe('OPEN');
    expect(clCycle?.status).toBe('OPEN');
  });

  it('closes British corporate cycle once configured deadline has passed', async () => {
    await prisma.tenant.create({
      data: {
        id: 't-gb-1',
        name: 'Acme UK Logistics',
        countryCode: 'GB',
        customTimezone: null,
      },
    });

    await prisma.evaluationCycle.create({
      data: {
        id: 'c-gb-1',
        tenantId: 't-gb-1',
        title: 'Annual Review 2025',
        status: 'OPEN',
        deadlineLocal: '2026-02-28T23:59:00',
      },
    });

    const refDate = new Date('2026-03-01T00:30:00Z');
    const closed = await evaluateDueCycles(refDate);

    expect(closed.map((c) => c.id)).toContain('c-gb-1');
    const cycle = await prisma.evaluationCycle.findUnique({ where: { id: 'c-gb-1' } });
    expect(cycle?.status).toBe('CLOSED');
  });

  it('preserves scheduled closure for tenant with explicit customTimezone override', async () => {
    await prisma.tenant.create({
      data: {
        id: 't-custom-1',
        name: 'Global Operations Hub',
        countryCode: 'MX',
        customTimezone: 'UTC',
      },
    });

    await prisma.evaluationCycle.create({
      data: {
        id: 'c-custom-1',
        tenantId: 't-custom-1',
        title: 'Sync Review UTC',
        status: 'OPEN',
        deadlineLocal: '2026-03-03T20:00:00',
      },
    });

    const refDate = new Date('2026-03-04T01:30:00Z');
    const closed = await evaluateDueCycles(refDate);

    expect(closed.map((c) => c.id)).toContain('c-custom-1');
    const cycle = await prisma.evaluationCycle.findUnique({ where: { id: 'c-custom-1' } });
    expect(cycle?.status).toBe('CLOSED');
  });
});
