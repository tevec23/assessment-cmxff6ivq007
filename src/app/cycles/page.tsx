import { prisma } from '@/lib/db/prisma';
import { COUNTRY_DEFAULT_TIMEZONES } from '@/lib/tenants/countryConfig';

export default async function CyclesPage() {
  const cycles = await prisma.evaluationCycle.findMany({
    include: { tenant: true },
  });

  return (
    <main className="p-8 max-w-5xl mx-auto font-sans">
      <header className="mb-8 border-b pb-4">
        <h1 className="text-2xl font-bold text-gray-900">Consola de Ciclos de Evaluacion</h1>
        <p className="text-gray-600 text-sm mt-1">
          Monitoreo operativo de procesos de evaluacion y vigencia por organizacion
        </p>
      </header>

      <div className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-gray-700">
            <tr>
              <th className="px-6 py-3 text-left font-semibold">Organizacion</th>
              <th className="px-6 py-3 text-left font-semibold">Pais / Zona</th>
              <th className="px-6 py-3 text-left font-semibold">Ciclo</th>
              <th className="px-6 py-3 text-left font-semibold">Fecha Limite</th>
              <th className="px-6 py-3 text-left font-semibold">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {cycles.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                  No hay ciclos registrados actualmente.
                </td>
              </tr>
            ) : (
              cycles.map((cycle) => {
                const tz = cycle.tenant?.customTimezone ||
                  (cycle.tenant?.countryCode ? COUNTRY_DEFAULT_TIMEZONES[cycle.tenant.countryCode] : 'UTC') || 'UTC';
                return (
                  <tr key={cycle.id}>
                    <td className="px-6 py-4 font-medium text-gray-900">{cycle.tenant?.name || 'N/A'}</td>
                    <td className="px-6 py-4 text-gray-600">{cycle.tenant?.countryCode || 'N/A'} ({tz})</td>
                    <td className="px-6 py-4 text-gray-800">{cycle.title}</td>
                    <td className="px-6 py-4 text-gray-600">{cycle.deadlineLocal}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-2 py-1 rounded text-xs font-semibold ${
                          cycle.status === 'OPEN'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {cycle.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
