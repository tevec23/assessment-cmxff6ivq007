import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../db/prisma';
import { auditOpenCycleDeadlines } from './deadlineAudit';

async function seed(id: string, countryCode: string, customTimezone: string | null, deadlineLocal: string, status: 'OPEN' | 'CLOSED' = 'OPEN') {
  await prisma.tenant.create({ data: { id: `t-${id}`, name: `Tenant ${id}`, countryCode, customTimezone } });
  await prisma.evaluationCycle.create({ data: { id: `c-${id}`, tenantId: `t-${id}`, title: `Ciclo ${id}`, status, deadlineLocal } });
}

describe('deadline audit (dry-run)', () => {
  beforeEach(() => prisma.$reset());

  it('classifies open cycles by how the fix moves their deadline, without changing data', async () => {
    await seed('mx', 'MX', null, '2026-03-10T23:59:00');
    await seed('gb', 'GB', null, '2026-02-28T23:59:00');
    await seed('es-soon', 'ES', null, '2026-03-10T23:59:00');
    await seed('jp-due', 'JP', 'Asia/Tokyo', '2026-03-05T23:59:00');
    await seed('broken', 'GB', null, 'no-es-fecha');
    await seed('closed', 'MX', null, '2026-03-01T23:59:00', 'CLOSED');

    // 5-mar 18:00Z: Tokio ya paso las 23:59 locales (14:59Z), pero el codigo anterior lo cerraba a las 23:59Z
    const items = await auditOpenCycleDeadlines(new Date('2026-03-05T18:00:00Z'));
    const byId = Object.fromEntries(items.map((i) => [i.cycleId, i]));

    expect(items).toHaveLength(5); // el ciclo cerrado no aparece
    expect(byId['c-mx']).toMatchObject({ impact: 'CIERRA_MAS_TARDE', shiftHours: 6, newDeadlineUtc: '2026-03-11T05:59:00.000Z' });
    expect(byId['c-gb']).toMatchObject({ impact: 'SIN_CAMBIO', shiftHours: 0 });
    expect(byId['c-es-soon']).toMatchObject({ impact: 'CIERRA_MAS_TEMPRANO', shiftHours: -1 });
    expect(byId['c-jp-due']).toMatchObject({ impact: 'CIERRE_INMEDIATO', shiftHours: -9 });
    expect(byId['c-broken'].impact).toBe('ERROR');

    const stillOpen = await prisma.evaluationCycle.findMany({ where: { status: 'OPEN' } });
    expect(stillOpen).toHaveLength(5);
  });
});
