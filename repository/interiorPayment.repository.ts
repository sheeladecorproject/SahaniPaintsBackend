import { prisma } from "../db/prisma.js";
import type { InteriorPayment, InteriorPaymentData } from "../dto/interiorPayment.dto.js";
import { BaseRepository } from "./base.repository.js";

class InteriorPaymentRepository extends BaseRepository<InteriorPayment, InteriorPaymentData, any> {
    constructor() {
        // @ts-ignore
        super(prisma.interior_payments, "INTERIOR_PAYMENT");
    }

    create = async (data: any): Promise<any> => {
        try {
            const payload: any = {
                interiorId: data.interiorId,
                projectId: data.projectId || null,
                projectName: data.projectName ?? null,
                amount: Number(data.amount),
                type: data.type === "INCOMING" ? "INCOMING" : "OUTGOING",
                paymentMode: data.paymentMode || "CASH",
                paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
                remarks: data.remarks || null,
            };

            if (payload.projectId && !payload.projectName) {
                const proj = await prisma.projects.findUnique({
                    where: { id: payload.projectId },
                    select: { name: true },
                });
                payload.projectName = proj?.name ?? null;
            }

            return await (prisma as any).interior_payments.create({
                data: payload,
                include: {
                    interior: { select: { name: true } },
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
            if (payload.amount !== undefined) {
                payload.amount = Number(payload.amount);
            }
            if (payload.paymentDate !== undefined && payload.paymentDate) {
                payload.paymentDate = new Date(payload.paymentDate);
            }
            if (payload.projectId) {
                const proj = await prisma.projects.findUnique({
                    where: { id: payload.projectId },
                    select: { name: true },
                });
                if (proj?.name) payload.projectName = proj.name;
            } else if (payload.projectId === null) {
                payload.projectName = null;
            }

            return await (prisma as any).interior_payments.update({
                where: { id },
                data: payload,
                include: {
                    interior: { select: { name: true } },
                    project: { select: { name: true } },
                },
            });
        } catch (error) {
            this.handlePrismaError(error);
        }
    };

    private buildFilterWhere = (data: any, filters: any) => {
        const where: any = {};

        if (data.search) {
            where.OR = [
                { remarks: { contains: data.search, mode: "insensitive" } },
                { projectName: { contains: data.search, mode: "insensitive" } },
                { project: { name: { contains: data.search, mode: "insensitive" } } },
            ];
        }

        if (filters.interiorId) {
            where.interiorId = filters.interiorId;
        }

        if (filters.projectId) {
            where.projectId = filters.projectId;
        }

        return where;
    };

    countAll = async (
        data: any,
        filters: any,
        _searchFields: string[] = []
    ): Promise<number> => {
        const where = this.buildFilterWhere(data, filters);
        return await (prisma as any).interior_payments.count({ where });
    };

    fetchAll = async (
        data: any,
        filters: any,
        _searchFields: string[] = []
    ): Promise<any[]> => {
        const where = this.buildFilterWhere(data, filters);

        return await (prisma as any).interior_payments.findMany({
            ...(data.limit ? { take: Number(data.limit) } : {}),
            ...(data.lastId ? { cursor: { id: data.lastId }, skip: 1 } : {}),
            where,
            include: {
                interior: {
                    select: {
                        name: true,
                    },
                },
                project: {
                    select: {
                        name: true,
                    },
                },
            },
            orderBy: [
                { paymentDate: "desc" as const },
                { createdAt: "desc" as const },
                { id: "desc" as const },
            ],
        });
    };
}

export { InteriorPaymentRepository };
