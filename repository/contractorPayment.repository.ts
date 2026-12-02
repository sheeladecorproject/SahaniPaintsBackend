import { prisma } from "../db/prisma.js";
import type { ContractorPayment, ContractorPaymentData } from "../dto/contractorPayment.dto.js";
import { BaseRepository } from "./base.repository.js";

class ContractorPaymentRepository extends BaseRepository<ContractorPayment, ContractorPaymentData, any> {
    constructor() {
        // @ts-ignore
        super(prisma.contractor_payments, "CONTRACTOR_PAYMENT");
    }

    private buildFilterWhere = (data: any, filters: any) => {
        const where: any = {};

        if (data.search) {
            where.remarks = {
                contains: data.search,
                mode: "insensitive"
            };
        }

        if (filters.contractorId) {
            where.contractorId = filters.contractorId;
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
        // @ts-ignore
        return await prisma.contractor_payments.count({ where });
    };

    fetchAll = async (
        data: any,
        filters: any,
        searchFields: string[] = []
    ): Promise<any[]> => {
        const where = this.buildFilterWhere(data, filters);

        // @ts-ignore
        return await prisma.contractor_payments.findMany({
            take: data.limit || 1000,
            ...(data.lastId ? { cursor: { id: data.lastId }, skip: 1 } : {}),
            where,
            include: {
                contractor: {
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

export { ContractorPaymentRepository };
