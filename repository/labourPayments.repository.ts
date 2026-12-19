import { prisma } from "../db/prisma.js";
import { BaseRepository } from "./base.repository.js";
import type { LabourPayments, LabourPaymentsData } from "../dto/labourPayments.dto.js";

class LabourPaymentsRepository extends BaseRepository<LabourPayments, LabourPaymentsData, any> {
    constructor() {
        // @ts-ignore
        super(prisma.labour_payments, "LABOUR_PAYMENTS");
    }

    create = async (data: any): Promise<any> => {
        try {
            const payload: any = { ...data };
            if (payload.projectId && !payload.projectName) {
                const proj = await prisma.projects.findUnique({
                    where: { id: payload.projectId },
                    select: { name: true },
                });
                payload.projectName = proj?.name ?? null;
            }
            return await prisma.labour_payments.create({
                data: payload,
                include: {
                    labour: { select: { name: true } },
                    project: { select: { name: true } },
                },
            });
        } catch (error) {
            this.handlePrismaError(error);
        }
    };

    update = async (data: any, id: string): Promise<any> => {
        try {
            const payload: any = { ...data };
            if (payload.projectId) {
                const proj = await prisma.projects.findUnique({
                    where: { id: payload.projectId },
                    select: { name: true },
                });
                if (proj?.name) payload.projectName = proj.name;
            } else if (payload.projectId === null) {
                payload.projectName = null;
            }
            return await prisma.labour_payments.update({
                where: { id },
                data: payload,
                include: {
                    labour: { select: { name: true } },
                    project: { select: { name: true } },
                },
            });
        } catch (error) {
            this.handlePrismaError(error);
        }
    };

    private buildFilterWhere = (filters: any) => {
        const where: any = {};

        if (filters.labourId) {
            where.labourId = filters.labourId;
        }

        if (filters.projectId) {
            where.projectId = filters.projectId;
        }

        return where;
    };

    countAll = async (
        _data: any,
        filters: any,
        _searchFields: string[] = []
    ): Promise<number> => {
        const where = this.buildFilterWhere(filters);
        return await prisma.labour_payments.count({ where });
    };

    fetchAll = async (
        data: any,
        filters: any,
        searchFields: string[] = []
    ): Promise<any[]> => {
        const where = this.buildFilterWhere(filters);

        return await prisma.labour_payments.findMany({
            ...(data.limit ? { take: Number(data.limit) } : {}),
            ...(data.lastId ? { cursor: { id: data.lastId }, skip: 1 } : {}),
            where,
            include: {
                labour: {
                    select: {
                        name: true
                    }
                },
                project: {
                    select: {
                        name: true
                    }
                }
            },
            orderBy: [
                { paymentDate: "desc" as const },
                { createdAt: "desc" as const },
                { id: "desc" as const }
            ]
        });
    }
}

export { LabourPaymentsRepository };
