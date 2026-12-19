import { prisma } from "../db/prisma.js";
import type { ProjectPayment, ProjectPaymentData } from "../dto/projectPayment.dto.js";
import { BaseRepository } from "./base.repository.js";

class ProjectPaymentRepository extends BaseRepository<ProjectPayment, ProjectPaymentData, any> {
    constructor() {
        // @ts-ignore
        super(prisma.project_payments, "PROJECT_PAYMENT");
    }

    create = async (data: any): Promise<any> => {
        try {
            return await prisma.$transaction(async (tx) => {
                const isIncoming = data.type !== "OUTGOING";
                let resolvedProjectName: string | null = data.projectName ?? null;
                let resolvedCustomerId: string | null = data.customerId ?? null;
                let resolvedCustomerName: string | null = data.customerName ?? null;

                if (data.projectId) {
                    const proj = await tx.projects.findUnique({
                        where: { id: data.projectId },
                        select: {
                            name: true,
                            customerId: true,
                            customer: { select: { name: true } },
                        },
                    });
                    if (proj) {
                        if (!resolvedProjectName) resolvedProjectName = proj.name;
                        if (!resolvedCustomerId) resolvedCustomerId = proj.customerId ?? null;
                        if (!resolvedCustomerName) resolvedCustomerName = proj.customer?.name ?? null;
                    }
                } else if (resolvedCustomerId && !resolvedCustomerName) {
                    const cust = await tx.customers.findUnique({
                        where: { id: resolvedCustomerId },
                        select: { name: true },
                    });
                    resolvedCustomerName = cust?.name ?? null;
                }

                const payment = await (tx.project_payments as any).create({
                    data: {
                        projectId: data.projectId || null,
                        projectName: resolvedProjectName,
                        customerId: resolvedCustomerId,
                        customerName: resolvedCustomerName,
                        amount: Number(data.amount),
                        type: isIncoming ? "INCOMING" : "OUTGOING",
                        paymentMode: data.paymentMode || "CASH",
                        paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
                        remarks: data.remarks || null,
                    },
                    include: {
                        project: {
                            select: {
                                name: true,
                                customerId: true,
                            }
                        },
                        customer: {
                            select: {
                                id: true,
                                name: true,
                            }
                        }
                    }
                });

                // Update paid field on projects when linked to an active project
                if (data.projectId) {
                    await tx.projects.update({
                        where: { id: data.projectId },
                        data: {
                            paid: {
                                [isIncoming ? "increment" : "decrement"]: Number(data.amount)
                            }
                        }
                    });
                }

                return payment;
            }, { maxWait: 15000, timeout: 20000 });
        } catch (error) {
            this.handlePrismaError(error);
        }
    }

    update = async (data: any, id: string): Promise<any> => {
        try {
            const updateData: any = { ...data };
            if (updateData.amount !== undefined) {
                updateData.amount = Number(updateData.amount);
            }
            if (updateData.projectId) {
                const proj = await prisma.projects.findUnique({
                    where: { id: updateData.projectId },
                    select: {
                        name: true,
                        customerId: true,
                        customer: { select: { name: true } },
                    },
                });
                if (proj) {
                    updateData.projectName = proj.name;
                    updateData.customerId = proj.customerId ?? null;
                    updateData.customerName = proj.customer?.name ?? null;
                }
            } else if (updateData.customerId !== undefined) {
                if (updateData.customerId) {
                    const cust = await prisma.customers.findUnique({
                        where: { id: updateData.customerId },
                        select: { name: true },
                    });
                    updateData.customerName = cust?.name ?? null;
                } else {
                    updateData.customerName = null;
                }
            }
            return await (prisma.project_payments as any).update({
                where: { id },
                data: updateData,
                include: {
                    project: {
                        select: {
                            name: true,
                            customerId: true,
                        }
                    },
                    customer: {
                        select: {
                            id: true,
                            name: true,
                        }
                    }
                }
            });
        } catch (error) {
            this.handlePrismaError(error);
        }
    }

    hardDelete = async (id: string): Promise<any> => {
        try {
            return await prisma.$transaction(async (tx) => {
                const payment = await tx.project_payments.findUnique({
                    where: { id }
                });

                if (!payment) {
                    throw new Error("Project payment record not found.");
                }

                const isIncoming = payment.type !== "OUTGOING";

                // Update paid field only if the linked project still exists
                if (payment.projectId) {
                    await tx.projects.update({
                        where: { id: payment.projectId },
                        data: {
                            paid: {
                                [isIncoming ? "decrement" : "increment"]: Number(payment.amount)
                            }
                        }
                    });
                }

                await tx.project_payments.delete({
                    where: { id }
                });

                return payment;
            }, { maxWait: 15000, timeout: 20000 });
        } catch (error) {
            this.handlePrismaError(error);
        }
    }

    private buildFilterWhere = (data: any, filters: any) => {
        const andConditions: any[] = [];

        if (data.search) {
            andConditions.push({
                OR: [
                    { project: { name: { contains: data.search, mode: "insensitive" } } },
                    { projectName: { contains: data.search, mode: "insensitive" } },
                    { customerName: { contains: data.search, mode: "insensitive" } },
                ],
            });
        }

        if (filters.projectId) {
            andConditions.push({ projectId: filters.projectId });
        }

        if (filters.customerId) {
            andConditions.push({
                OR: [
                    { customerId: filters.customerId },
                    { project: { customerId: filters.customerId } },
                ],
            });
        }

        if (andConditions.length === 0) return {};
        if (andConditions.length === 1) return andConditions[0];
        return { AND: andConditions };
    };

    countAll = async (
        data: any,
        filters: any,
        _searchFields: string[] = []
    ): Promise<number> => {
        const where = this.buildFilterWhere(data, filters);
        // @ts-ignore
        return await prisma.project_payments.count({ where });
    };

    fetchAll = async (
        data: any,
        filters: any,
        searchFields: string[] = []
    ): Promise<any[]> => {
        const where = this.buildFilterWhere(data, filters);

        // @ts-ignore
        return await prisma.project_payments.findMany({
            ...(data.limit ? { take: Number(data.limit) } : {}),
            ...(data.lastId ? { cursor: { id: data.lastId }, skip: 1 } : {}),
            where,
            include: {
                project: {
                    select: {
                        name: true,
                        customerId: true,
                    }
                },
                customer: {
                    select: {
                        id: true,
                        name: true,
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

export { ProjectPaymentRepository };
