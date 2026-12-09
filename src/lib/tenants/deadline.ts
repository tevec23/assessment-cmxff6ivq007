import type { Tenant } from '../db/prisma';
import { getCountryDefaultTimezone } from './countryConfig';

/** true si `timeZone` es un identificador IANA que el motor reconoce. */
export function isValidTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Zona horaria efectiva del tenant: customTimezone si existe y es valida,
 * si no la zona por defecto de su pais. Una customTimezone mal escrita no
 * debe romper el calculo: se avisa en el log y se usa la del pais.
 */
export function resolveTenantTimezone(tenant?: Pick<Tenant, 'countryCode' | 'customTimezone'> | null): string {
  const countryTz = getCountryDefaultTimezone(tenant?.countryCode ?? '');
  const custom = tenant?.customTimezone?.trim();
  if (custom) {
    if (isValidTimezone(custom)) return custom;
    console.warn(`[deadline] customTimezone invalida "${custom}" (pais ${tenant?.countryCode}); se usa ${countryTz}`);
  }
  return countryTz;
}

/** Offset (ms) de la zona `timeZone` en el instante `epochMs`. */
function getTimezoneOffsetMs(epochMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(epochMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - (epochMs - (epochMs % 1000));
}

/**
 * Convierte un `deadlineLocal` (hora de pared, sin zona) al instante UTC real
 * segun la zona horaria indicada. Si el string ya trae zona (Z u offset), se respeta.
 */
export function localDeadlineToUtc(deadlineLocal: string, timeZone: string): Date {
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(deadlineLocal)) {
    return new Date(deadlineLocal);
  }
  const m = deadlineLocal.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) throw new Error(`INVALID_DEADLINE: ${deadlineLocal}`);
  const [, y, mo, d, h, mi, s] = m;
  const wallClockAsUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi, s ? +s : 0);

  // Dos pasadas para cubrir cambios de horario (DST) cerca del vencimiento.
  let utc = wallClockAsUtc - getTimezoneOffsetMs(wallClockAsUtc, timeZone);
  const secondOffset = getTimezoneOffsetMs(utc, timeZone);
  utc = wallClockAsUtc - secondOffset;
  return new Date(utc);
}

/** Instante UTC en que vence el ciclo, segun la zona del tenant. */
export function getCycleDeadlineUtc(cycle: {
  deadlineLocal: string;
  tenant?: Pick<Tenant, 'countryCode' | 'customTimezone'> | null;
}): Date {
  return localDeadlineToUtc(cycle.deadlineLocal, resolveTenantTimezone(cycle.tenant));
}
