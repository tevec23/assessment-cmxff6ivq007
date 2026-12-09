import { prisma } from '../db/prisma';
import { getCycleDeadlineUtc, resolveTenantTimezone } from '../tenants/deadline';

export type DeadlineImpact =
  | 'SIN_CAMBIO' // el cierre no se mueve
  | 'CIERRA_MAS_TARDE' // UTC negativo: el ciclo gana horas (lo que corrige el incidente)
  | 'CIERRA_MAS_TEMPRANO' // UTC positivo: el ciclo pierde horas, pero aun no vence
  | 'CIERRE_INMEDIATO' // UTC positivo: ya vencio en hora local y el proximo barrido lo cierra
  | 'ERROR'; // datos del ciclo que no se pueden interpretar

export interface DeadlineAuditItem {
  cycleId: string;
  cycleTitle: string;
  tenantId: string;
  tenantName: string;
  timezone: string;
  deadlineLocal: string;
  previousDeadlineUtc: string | null;
  newDeadlineUtc: string | null;
  shiftHours: number | null;
  impact: DeadlineImpact;
  error?: string;
}

/** Cierre como lo calculaba el codigo anterior: la hora local tratada como UTC. */
function legacyDeadlineUtc(deadlineLocal: string): Date {
  return new Date(deadlineLocal.endsWith('Z') ? deadlineLocal : `${deadlineLocal}Z`);
}

/**
 * Solo lectura (dry-run): lista los ciclos abiertos y compara su cierre antes y
 * despues de la correccion de zona horaria. No modifica ningun dato.
 */
export async function auditOpenCycleDeadlines(referenceTime?: Date): Promise<DeadlineAuditItem[]> {
  const now = (referenceTime || new Date()).getTime();
  const cycles = await prisma.evaluationCycle.findMany({ where: { status: 'OPEN' }, include: { tenant: true } });

  return cycles.map((cycle) => {
    const base = {
      cycleId: cycle.id,
      cycleTitle: cycle.title,
      tenantId: cycle.tenantId,
      tenantName: cycle.tenant?.name || 'Desconocido',
      timezone: resolveTenantTimezone(cycle.tenant),
      deadlineLocal: cycle.deadlineLocal,
    };
    try {
      const previous = legacyDeadlineUtc(cycle.deadlineLocal);
      const next = getCycleDeadlineUtc(cycle);
      const shiftMs = next.getTime() - previous.getTime();
      let impact: DeadlineImpact = 'SIN_CAMBIO';
      if (shiftMs > 0) impact = 'CIERRA_MAS_TARDE';
      else if (shiftMs < 0) impact = now >= next.getTime() ? 'CIERRE_INMEDIATO' : 'CIERRA_MAS_TEMPRANO';
      return {
        ...base,
        previousDeadlineUtc: isNaN(previous.getTime()) ? null : previous.toISOString(),
        newDeadlineUtc: next.toISOString(),
        shiftHours: isNaN(previous.getTime()) ? null : shiftMs / 3_600_000,
        impact,
      };
    } catch (error: any) {
      return { ...base, previousDeadlineUtc: null, newDeadlineUtc: null, shiftHours: null, impact: 'ERROR' as const, error: error.message };
    }
  });
}
