import { NextResponse } from 'next/server';
import { evaluateDueCycles } from '@/lib/scheduler/cycleEvaluator';

export async function POST(request: Request) {
  try {
    let refTime: Date | undefined;
    const body = await request.json().catch(() => ({}));
    if (body.referenceTime) {
      refTime = new Date(body.referenceTime);
    }

    const closed = await evaluateDueCycles(refTime);
    return NextResponse.json({ success: true, closedCycles: closed });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
