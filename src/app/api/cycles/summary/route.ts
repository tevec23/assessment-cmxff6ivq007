import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { buildCycleSummary } from '@/lib/dashboard/cycleSummary';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const cycleId = searchParams.get('cycleId');

    if (cycleId) {
      const summary = await buildCycleSummary(cycleId);
      return NextResponse.json({ success: true, summary });
    }

    const cycles = await prisma.evaluationCycle.findMany();
    const summaries = await Promise.all(
      cycles.map((c) => buildCycleSummary(c.id).catch(() => null))
    );

    return NextResponse.json({
      success: true,
      summaries: summaries.filter(Boolean),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
