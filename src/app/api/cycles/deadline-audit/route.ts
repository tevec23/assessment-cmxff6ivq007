import { NextResponse } from 'next/server';
import { auditOpenCycleDeadlines } from '@/lib/scheduler/deadlineAudit';

// Solo lectura: reporte previo al despliegue de los ciclos abiertos cuyo cierre cambia.
export async function GET(request: Request) {
  try {
    const ref = new URL(request.url).searchParams.get('referenceTime');
    const items = await auditOpenCycleDeadlines(ref ? new Date(ref) : undefined);
    const totals = items.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.impact]: (acc[i.impact] || 0) + 1 }), {});
    return NextResponse.json({ success: true, totals, items });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
