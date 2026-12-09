export interface Tenant {
  id: string;
  name: string;
  countryCode: string;
  customTimezone: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EvaluationCycle {
  id: string;
  tenantId: string;
  title: string;
  status: 'OPEN' | 'CLOSED';
  deadlineLocal: string;
  createdAt: Date;
  updatedAt: Date;
  tenant?: Tenant;
}

export interface EvaluationSubmission {
  id: string;
  cycleId: string;
  employeeId: string;
  evaluatorId: string;
  answersJson: string;
  submittedAt: Date;
}

class InMemoryStore {
  tenants: Map<string, Tenant> = new Map();
  evaluationCycles: Map<string, EvaluationCycle> = new Map();
  submissions: Map<string, EvaluationSubmission> = new Map();

  clear() {
    this.tenants.clear();
    this.evaluationCycles.clear();
    this.submissions.clear();
  }
}

const store = new InMemoryStore();

export const prisma = {
  tenant: {
    findUnique: async (args: { where: { id: string } }): Promise<Tenant | null> => {
      return store.tenants.get(args.where.id) || null;
    },
    findMany: async (): Promise<Tenant[]> => {
      return Array.from(store.tenants.values());
    },
    create: async (args: { data: Omit<Tenant, 'createdAt' | 'updatedAt'> & { createdAt?: Date; updatedAt?: Date } }): Promise<Tenant> => {
      const now = new Date();
      const record: Tenant = {
        ...args.data,
        customTimezone: args.data.customTimezone ?? null,
        createdAt: args.data.createdAt || now,
        updatedAt: args.data.updatedAt || now,
      };
      store.tenants.set(record.id, record);
      return record;
    },
    deleteMany: async () => {
      store.tenants.clear();
      return { count: 0 };
    },
  },
  evaluationCycle: {
    findUnique: async (args: { where: { id: string }; include?: { tenant?: boolean } }): Promise<EvaluationCycle | null> => {
      const cycle = store.evaluationCycles.get(args.where.id);
      if (!cycle) return null;
      if (args.include?.tenant) {
        const tenant = store.tenants.get(cycle.tenantId);
        return { ...cycle, tenant };
      }
      return { ...cycle };
    },
    findMany: async (args?: { where?: { status?: 'OPEN' | 'CLOSED'; tenantId?: string }; include?: { tenant?: boolean } }): Promise<EvaluationCycle[]> => {
      let results = Array.from(store.evaluationCycles.values());
      if (args?.where?.status) {
        results = results.filter((c) => c.status === args.where!.status);
      }
      if (args?.where?.tenantId) {
        results = results.filter((c) => c.tenantId === args.where!.tenantId);
      }
      if (args?.include?.tenant) {
        results = results.map((c) => ({
          ...c,
          tenant: store.tenants.get(c.tenantId),
        }));
      }
      return results;
    },
    create: async (args: { data: Omit<EvaluationCycle, 'createdAt' | 'updatedAt'> & { createdAt?: Date; updatedAt?: Date } }): Promise<EvaluationCycle> => {
      const now = new Date();
      const record: EvaluationCycle = {
        ...args.data,
        createdAt: args.data.createdAt || now,
        updatedAt: args.data.updatedAt || now,
      };
      store.evaluationCycles.set(record.id, record);
      return record;
    },
    update: async (args: { where: { id: string }; data: Partial<EvaluationCycle> }): Promise<EvaluationCycle> => {
      const existing = store.evaluationCycles.get(args.where.id);
      if (!existing) throw new Error(`Cycle not found: ${args.where.id}`);
      const updated: EvaluationCycle = {
        ...existing,
        ...args.data,
        updatedAt: new Date(),
      };
      store.evaluationCycles.set(updated.id, updated);
      return updated;
    },
    deleteMany: async () => {
      store.evaluationCycles.clear();
      return { count: 0 };
    },
  },
  evaluationSubmission: {
    findMany: async (args?: { where?: { cycleId?: string } }): Promise<EvaluationSubmission[]> => {
      let results = Array.from(store.submissions.values());
      if (args?.where?.cycleId) {
        results = results.filter((s) => s.cycleId === args.where!.cycleId);
      }
      return results;
    },
    create: async (args: { data: Omit<EvaluationSubmission, 'id'> & { id?: string } }): Promise<EvaluationSubmission> => {
      const id = args.data.id || `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const record: EvaluationSubmission = {
        ...args.data,
        id,
      };
      store.submissions.set(id, record);
      return record;
    },
    deleteMany: async () => {
      store.submissions.clear();
      return { count: 0 };
    },
  },
  $reset: () => {
    store.clear();
  },
};
