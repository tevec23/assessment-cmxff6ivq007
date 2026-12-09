import { prisma, EvaluationCycle } from '../db/prisma';
import { getCycleDeadlineUtc } from '../tenants/deadline';

export async function evaluateDueCycles(referenceTime?: Date): Promise<EvaluationCycle[]> {
  const now = referenceTime || new Date();
  const openCycles = await prisma.evaluationCycle.findMany({
    where: { status: 'OPEN' },
    include: { tenant: true },
  });

  const closedCycles: EvaluationCycle[] = [];

  for (const cycle of openCycles) {
    // Un ciclo con datos invalidos no debe frenar el cierre de los demas.
    try {
      const deadlineUtc = getCycleDeadlineUtc(cycle);

      if (now.getTime() >= deadlineUtc.getTime()) {
        const updated = await prisma.evaluationCycle.update({
          where: { id: cycle.id },
          data: { status: 'CLOSED' },
        });
        closedCycles.push(updated);
      }
    } catch (error) {
      console.error(`[sweep] no se pudo evaluar el ciclo ${cycle.id}:`, error);
    }
  }

  return closedCycles;
}
