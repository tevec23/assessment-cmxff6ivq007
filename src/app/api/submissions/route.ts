import { NextResponse } from 'next/server';
import { validateAndCreateSubmission } from '@/lib/submissions/submissionGuard';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { cycleId, employeeId, evaluatorId, answers, referenceTime } = body;

    if (!cycleId || !employeeId || !evaluatorId || !answers) {
      return NextResponse.json(
        { error: 'PARAMETROS_FALTANTES', message: 'Faltan campos obligatorios en el envio' },
        { status: 400 }
      );
    }

    const refDate = referenceTime ? new Date(referenceTime) : undefined;
    const submission = await validateAndCreateSubmission(
      { cycleId, employeeId, evaluatorId, answers },
      refDate
    );

    return NextResponse.json({ success: true, submission }, { status: 201 });
  } catch (error: any) {
    if (error.message === 'CYCLE_EXPIRED') {
      return NextResponse.json(
        { error: 'CYCLE_EXPIRED', message: 'El plazo para enviar evaluaciones en este ciclo ha finalizado' },
        { status: 409 }
      );
    }
    if (error.message === 'CYCLE_NOT_FOUND') {
      return NextResponse.json(
        { error: 'CYCLE_NOT_FOUND', message: 'El ciclo de evaluacion indicado no existe' },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}
