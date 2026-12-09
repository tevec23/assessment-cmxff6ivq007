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
});
