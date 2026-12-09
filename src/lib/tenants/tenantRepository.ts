import { prisma, Tenant } from '../db/prisma';

export async function getTenantById(id: string): Promise<Tenant | null> {
  return prisma.tenant.findUnique({ where: { id } });
}

export async function listTenants(): Promise<Tenant[]> {
  return prisma.tenant.findMany();
}

export async function registerTenant(data: {
  id: string;
  name: string;
  countryCode: string;
  customTimezone?: string | null;
}): Promise<Tenant> {
  return prisma.tenant.create({
    data: {
      id: data.id,
      name: data.name,
      countryCode: data.countryCode,
      customTimezone: data.customTimezone || null,
    },
  });
}
