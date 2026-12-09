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

  it('closes Mexican cycle just after 23:59 local time and not before', async () => {
    await prisma.tenant.create({
      data: { id: 't-mx-edge', name: 'Grupo Textil Bajio', countryCode: 'MX', customTimezone: null },
    });
    await prisma.evaluationCycle.create({
      data: { id: 'c-mx-edge', tenantId: 't-mx-edge', title: 'Evaluacion Anual 2025', status: 'OPEN', deadlineLocal: '2026-03-03T23:59:00' },
    });

    // 23:58 hora del centro (05:58Z): sigue abierto
    let closed = await evaluateDueCycles(new Date('2026-03-04T05:58:00Z'));
    expect(closed).toHaveLength(0);

    // 23:59 hora del centro (05:59Z): se cierra
    closed = await evaluateDueCycles(new Date('2026-03-04T05:59:00Z'));
    expect(closed.map((c) => c.id)).toContain('c-mx-edge');
  });

  it('closes Chilean cycle at 23:59 local time after the DST change (UTC-4)', async () => {
    await prisma.tenant.create({
      data: { id: 't-cl-dst', name: 'Minera Andina Sur', countryCode: 'CL', customTimezone: null },
    });
    await prisma.evaluationCycle.create({
      data: { id: 'c-cl-dst', tenantId: 't-cl-dst', title: 'Desempeno Abril', status: 'OPEN', deadlineLocal: '2026-04-10T23:59:00' },
    });

    let closed = await evaluateDueCycles(new Date('2026-04-11T03:58:00Z'));
    expect(closed).toHaveLength(0);

    closed = await evaluateDueCycles(new Date('2026-04-11T03:59:00Z'));
    expect(closed.map((c) => c.id)).toContain('c-cl-dst');
  });

  it('keeps closing other tenants when one cycle has invalid data', async () => {
    await prisma.tenant.create({ data: { id: 't-bad-tz', name: 'Zona mal escrita', countryCode: 'MX', customTimezone: 'Mexico/Centr0' } });
    await prisma.tenant.create({ data: { id: 't-gb-ok', name: 'UK Org', countryCode: 'GB', customTimezone: null } });
    await prisma.evaluationCycle.create({ data: { id: 'c-bad-date', tenantId: 't-gb-ok', title: 'Fecha rota', status: 'OPEN', deadlineLocal: 'no-es-fecha' } });
    await prisma.evaluationCycle.create({ data: { id: 'c-bad-tz', tenantId: 't-bad-tz', title: 'Ciclo MX', status: 'OPEN', deadlineLocal: '2026-03-03T23:59:00' } });
    await prisma.evaluationCycle.create({ data: { id: 'c-gb-ok', tenantId: 't-gb-ok', title: 'Annual Review', status: 'OPEN', deadlineLocal: '2026-02-28T23:59:00' } });

    const closed = await evaluateDueCycles(new Date('2026-03-04T06:00:00Z'));
    const ids = closed.map((c) => c.id);
    expect(ids).toContain('c-gb-ok');
    expect(ids).toContain('c-bad-tz'); // usa la zona del pais (MX) en vez de fallar
    expect(ids).not.toContain('c-bad-date');
    const broken = await prisma.evaluationCycle.findUnique({ where: { id: 'c-bad-date' } });
    expect(broken?.status).toBe('OPEN');
  });
});
