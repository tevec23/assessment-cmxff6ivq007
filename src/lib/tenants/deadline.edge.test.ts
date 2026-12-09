import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../db/prisma';
import { evaluateDueCycles } from '../scheduler/cycleEvaluator';
import { validateAndCreateSubmission } from '../submissions/submissionGuard';
import { buildCycleSummary } from '../dashboard/cycleSummary';

async function seedCycle(id: string, countryCode: string, customTimezone: string | null, deadlineLocal: string) {
  await prisma.tenant.create({ data: { id: `t-${id}`, name: `Tenant ${id}`, countryCode, customTimezone } });
  await prisma.evaluationCycle.create({
    data: { id: `c-${id}`, tenantId: `t-${id}`, title: `Ciclo ${id}`, status: 'OPEN', deadlineLocal },
  });
  return `c-${id}`;
}

/** Verifica que el ciclo sigue abierto un minuto antes y se cierra exactamente al vencer. */
async function expectClosesAt(cycleId: string, oneMinuteBeforeUtc: string, deadlineUtc: string) {
  expect(await evaluateDueCycles(new Date(oneMinuteBeforeUtc))).toHaveLength(0);
  const closed = await evaluateDueCycles(new Date(deadlineUtc));
  expect(closed.map((c) => c.id)).toContain(cycleId);
}

describe('deadline edge cases across timezones', () => {
  beforeEach(() => {
    prisma.$reset();
  });

  it('positive UTC offset: Asia/Tokyo (UTC+9) closes at 23:59 local, not before', async () => {
    const id = await seedCycle('jp', 'JP', 'Asia/Tokyo', '2026-03-03T23:59:00');
    // 23:58 / 23:59 en Tokio = 14:58Z / 14:59Z del mismo dia
    await expectClosesAt(id, '2026-03-03T14:58:00Z', '2026-03-03T14:59:00Z');
  });

  it('non-whole-hour offset: Asia/Kolkata (UTC+5:30) closes at 23:59 local, not before', async () => {
    const id = await seedCycle('in', 'IN', 'Asia/Kolkata', '2026-03-03T23:59:00');
    // 23:58 / 23:59 en India = 18:28Z / 18:29Z
    await expectClosesAt(id, '2026-03-03T18:28:00Z', '2026-03-03T18:29:00Z');
  });

  it('DST change day: America/New_York deadline on the March clock change uses the new offset (UTC-4)', async () => {
    // El 8 de marzo de 2026 EE.UU. adelanta el reloj a las 02:00 (EST UTC-5 -> EDT UTC-4)
    const id = await seedCycle('us', 'US', 'America/New_York', '2026-03-08T23:59:00');
    await expectClosesAt(id, '2026-03-09T03:58:00Z', '2026-03-09T03:59:00Z');
  });

  it('day and year rollover: Pacific/Auckland (UTC+13) deadline on Dec 31 23:59 local', async () => {
    // 31-dic 23:59 en Auckland (horario de verano) = 31-dic 10:59Z
    const id = await seedCycle('nz', 'NZ', 'Pacific/Auckland', '2026-12-31T23:59:00');
    await expectClosesAt(id, '2026-12-31T10:58:00Z', '2026-12-31T10:59:00Z');
  });

  it('customTimezone different from the country: MX tenant with Europe/Madrid closes on Madrid time', async () => {
    // 23:59 en Madrid (CET, UTC+1) = 22:59Z; con la zona de Mexico seria 05:59Z del dia siguiente
    const id = await seedCycle('mx-mad', 'MX', 'Europe/Madrid', '2026-03-03T23:59:00');
    await expectClosesAt(id, '2026-03-03T22:58:00Z', '2026-03-03T22:59:00Z');
  });

  it('consistency in Tokyo: sweep, submission and countdown switch at the same minute', async () => {
    const id = await seedCycle('jp-sync', 'JP', 'Asia/Tokyo', '2026-03-03T23:59:00');
    const answer = { cycleId: id, employeeId: 'emp-1', evaluatorId: 'mgr-1', answers: { score: 80 } };

    // 22:59 en Tokio: falta 1 hora
    expect((await buildCycleSummary(id, new Date('2026-03-03T13:59:00Z'))).remainingHours).toBe(1);

    // Ultimo instante antes de las 23:59: los tres coinciden en que sigue abierto
    const justBefore = new Date('2026-03-03T14:58:59.999Z');
    const before = await buildCycleSummary(id, justBefore);
    expect(before.status).toBe('OPEN');
    expect(before.remainingHours).toBe(0);
    expect((await validateAndCreateSubmission(answer, justBefore)).cycleId).toBe(id);
    expect(await evaluateDueCycles(justBefore)).toHaveLength(0);

    // 23:59 en Tokio: el envio se rechaza, el contador esta en 0 y el lote cierra
    const deadline = new Date('2026-03-03T14:59:00Z');
    await expect(validateAndCreateSubmission(answer, deadline)).rejects.toThrow('CYCLE_EXPIRED');
    expect((await buildCycleSummary(id, deadline)).remainingHours).toBe(0);
    expect((await evaluateDueCycles(deadline)).map((c) => c.id)).toContain(id);
    expect((await buildCycleSummary(id, deadline)).status).toBe('CLOSED');
  });
});
