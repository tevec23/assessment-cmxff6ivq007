import { prisma } from '../db/prisma';

export interface CycleSummaryItem {
  cycleId: string;
  cycleTitle: string;
  tenantId: string;
  tenantName: string;
  countryCode: string;
  status: 'OPEN' | 'CLOSED';
  deadlineLocal: string;
  remainingHours: number;
}

export async function buildCycleSummary(
  cycleId: string,
  referenceTime?: Date
): Promise<CycleSummaryItem> {
  const now = referenceTime || new Date();
  const cycle = await prisma.evaluationCycle.findUnique({
    where: { id: cycleId },
    include: { tenant: true },
  });

  if (!cycle) {
    throw new Error('CYCLE_NOT_FOUND');
  }

  if (cycle.status === 'CLOSED') {
    return {
      cycleId: cycle.id,
      cycleTitle: cycle.title,
      tenantId: cycle.tenantId,
      tenantName: cycle.tenant?.name || 'Desconocido',
      countryCode: cycle.tenant?.countryCode || 'CL',
      status: 'CLOSED',
      deadlineLocal: cycle.deadlineLocal,
      remainingHours: 0,
    };
  }

  const deadlineUtc = new Date(cycle.deadlineLocal.endsWith('Z') ? cycle.deadlineLocal : `${cycle.deadlineLocal}Z`);
  const diffMs = deadlineUtc.getTime() - now.getTime();
  const remainingHours = diffMs > 0 ? Math.floor(diffMs / (1000 * 60 * 60)) : 0;

  return {
    cycleId: cycle.id,
    cycleTitle: cycle.title,
    tenantId: cycle.tenantId,
    tenantName: cycle.tenant?.name || 'Desconocido',
    countryCode: cycle.tenant?.countryCode || 'CL',
    status: cycle.status,
    deadlineLocal: cycle.deadlineLocal,
    remainingHours,
  };
}
