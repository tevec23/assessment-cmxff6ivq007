import { prisma, EvaluationSubmission } from '../db/prisma';

export interface CreateSubmissionInput {
  cycleId: string;
  employeeId: string;
  evaluatorId: string;
  answers: Record<string, any>;
}

export async function validateAndCreateSubmission(
  input: CreateSubmissionInput,
  referenceTime?: Date
): Promise<EvaluationSubmission> {
  const now = referenceTime || new Date();
  const cycle = await prisma.evaluationCycle.findUnique({
    where: { id: input.cycleId },
    include: { tenant: true },
  });

  if (!cycle) {
    throw new Error('CYCLE_NOT_FOUND');
  }

  if (cycle.status === 'CLOSED') {
    throw new Error('CYCLE_EXPIRED');
  }

  const deadlineUtc = new Date(cycle.deadlineLocal.endsWith('Z') ? cycle.deadlineLocal : `${cycle.deadlineLocal}Z`);
  if (now.getTime() >= deadlineUtc.getTime()) {
    throw new Error('CYCLE_EXPIRED');
  }

  return prisma.evaluationSubmission.create({
    data: {
      cycleId: input.cycleId,
      employeeId: input.employeeId,
      evaluatorId: input.evaluatorId,
      answersJson: JSON.stringify(input.answers),
      submittedAt: now,
    },
  });
}
