import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../db/prisma';
import { validateAndCreateSubmission } from './submissionGuard';

describe('submissionGuard', () => {
  beforeEach(() => {
    prisma.$reset();
  });

  it('records pending employee evaluation submissions on active corporate cycles', async () => {
    await prisma.tenant.create({
      data: {
        id: 't-mx-sub',
        name: 'Corporativo CDMX',
        countryCode: 'MX',
        customTimezone: null,
      },
    });

    await prisma.evaluationCycle.create({
      data: {
        id: 'c-mx-sub',
        tenantId: 't-mx-sub',
        title: 'Evaluacion Comercial 2026',
        status: 'OPEN',
        deadlineLocal: '2026-03-03T23:59:00',
      },
    });

    const testSubmissionTime = new Date('2026-03-04T00:30:00Z');

    const submission = await validateAndCreateSubmission(
      {
        cycleId: 'c-mx-sub',
        employeeId: 'emp-101',
        evaluatorId: 'mgr-202',
        answers: { score: 95, comments: 'Cumplimiento sobresaliente' },
      },
      testSubmissionTime
    );

    expect(submission).toBeDefined();
    expect(submission.id).toBeDefined();
    expect(submission.cycleId).toBe('c-mx-sub');
  });

  it('rejects evaluation submission after cycle deadline has elapsed', async () => {
    await prisma.tenant.create({
      data: {
        id: 't-gb-sub',
        name: 'London HQ',
        countryCode: 'GB',
        customTimezone: null,
      },
    });

    await prisma.evaluationCycle.create({
      data: {
        id: 'c-gb-sub',
        tenantId: 't-gb-sub',
        title: 'Q4 Performance Review',
        status: 'OPEN',
        deadlineLocal: '2026-02-28T23:59:00',
      },
    });

    const pastDate = new Date('2026-03-02T12:00:00Z');

    await expect(
      validateAndCreateSubmission(
        {
          cycleId: 'c-gb-sub',
          employeeId: 'emp-303',
          evaluatorId: 'mgr-404',
          answers: { score: 80 },
        },
        pastDate
      )
    ).rejects.toThrow('CYCLE_EXPIRED');
  });

  it('accepts Mexican web submission at 19:15 local time on deadline day (issue #42)', async () => {
    await prisma.tenant.create({
      data: { id: 't-mx-42', name: 'Cuenta MX Issue 42', countryCode: 'MX', customTimezone: null },
    });
    await prisma.evaluationCycle.create({
      data: { id: 'c-mx-42', tenantId: 't-mx-42', title: 'Evaluacion 2026', status: 'OPEN', deadlineLocal: '2026-03-03T23:59:00' },
    });

    // 19:15 hora del centro = 01:15Z del dia siguiente
    const submission = await validateAndCreateSubmission(
      { cycleId: 'c-mx-42', employeeId: 'emp-42', evaluatorId: 'mgr-42', answers: { score: 90 } },
      new Date('2026-03-04T01:15:00Z')
    );
    expect(submission.cycleId).toBe('c-mx-42');
  });

  it('rejects Mexican submission once 23:59 local time has passed', async () => {
    await prisma.tenant.create({
      data: { id: 't-mx-late', name: 'Cuenta MX', countryCode: 'MX', customTimezone: null },
    });
    await prisma.evaluationCycle.create({
      data: { id: 'c-mx-late', tenantId: 't-mx-late', title: 'Evaluacion 2026', status: 'OPEN', deadlineLocal: '2026-03-03T23:59:00' },
    });

    await expect(
      validateAndCreateSubmission(
        { cycleId: 'c-mx-late', employeeId: 'emp-1', evaluatorId: 'mgr-1', answers: { score: 70 } },
        new Date('2026-03-04T06:00:00Z')
      )
    ).rejects.toThrow('CYCLE_EXPIRED');
  });
});
