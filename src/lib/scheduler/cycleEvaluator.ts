import { prisma, EvaluationCycle } from '../db/prisma';

export async function evaluateDueCycles(referenceTime?: Date): Promise<EvaluationCycle[]> {
  const now = referenceTime || new Date();
  const openCycles = await prisma.evaluationCycle.findMany({
    where: { status: 'OPEN' },
    include: { tenant: true },
  });

  const closedCycles: EvaluationCycle[] = [];

  for (const cycle of openCycles) {
    const deadlineUtc = new Date(cycle.deadlineLocal.endsWith('Z') ? cycle.deadlineLocal : `${cycle.deadlineLocal}Z`);

    if (now.getTime() >= deadlineUtc.getTime()) {
      const updated = await prisma.evaluationCycle.update({
        where: { id: cycle.id },
        data: { status: 'CLOSED' },
      });
      closedCycles.push(updated);
    }
  }

  return closedCycles;
}
