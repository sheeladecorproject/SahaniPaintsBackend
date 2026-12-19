import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../db/prisma.js";
import type { ProjectMaterialLog, ProjectMaterialLogData } from "../dto/projectMaterialLog.dto.js";
import { BaseRepository } from "./base.repository.js";

class ProjectMaterialLogRepository extends BaseRepository<ProjectMaterialLog, ProjectMaterialLogData, any> {
    constructor() {
        // @ts-ignore
        super(prisma.project_material_logs, "PROJECT_MATERIAL_LOG");
    }

    private buildLogWhere = (data: any, filters: any) => {
        const where: any = {};

        if (data.search) {
            where.product = {
                OR: [
                    {
                        name: {
                            contains: data.search,
                            mode: "insensitive"
                        }
                    },
                    {
                        size: {
                            contains: data.search,
                            mode: "insensitive"
                        }
                    }
                ]
            };
        }

        if (filters.projectId) {
            where.projectId = filters.projectId;
        }

        if (filters.productId) {
            where.productId = filters.productId;
        }

        if (filters.date) {
            const rawDate = String(filters.date).trim();
            const start = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
                ? new Date(`${rawDate}T00:00:00.000Z`)
                : new Date(rawDate);
            const end = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
                ? new Date(`${rawDate}T23:59:59.999Z`)
                : new Date(rawDate);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
                start.setUTCHours(0, 0, 0, 0);
                end.setUTCHours(23, 59, 59, 999);
            }
            where.date = {
                gte: start,
                lte: end
            };
        }

        return where;
    };

    create = async (data: any): Promise<any> => {
        try {
            return await prisma.project_material_logs.create({
                data,
                include: {
                    project: {
                        select: {
                            name: true
                        }
                    },
                    product: {
                        select: {
                            id: true,
                            name: true,
                            price: true,
                            // category: true, // Disabled - see SPEC_PRODUCT_CATEGORY.md
                            size: true,
                            brand: true,
                            coverageSqFt: true,
                            coverageRnFt: true,
                        }
                    }
                }
            });
        } catch (error) {
            this.handlePrismaError(error);
        }
    };

    update = async (data: any, id: string): Promise<any> => {
        try {
            const payload: any = {};
            if (data.projectId !== undefined) payload.projectId = data.projectId;
            if (data.productId !== undefined) payload.productId = data.productId;
            if (data.quantity !== undefined) payload.quantity = Number(data.quantity);
            if (data.date !== undefined && data.date) {
                const rawDate = String(data.date).trim();
                payload.date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
                    ? new Date(`${rawDate}T00:00:00.000Z`)
                    : new Date(rawDate);
            }

            return await prisma.project_material_logs.update({
                where: { id },
                data: payload,
                include: {
                    project: {
                        select: {
                            name: true
                        }
                    },
                    product: {
                        select: {
                            id: true,
                            name: true,
                            price: true,
                            size: true,
                            brand: true,
                            coverageSqFt: true,
                            coverageRnFt: true,
                        }
                    }
                }
            });
        } catch (error) {
            this.handlePrismaError(error);
        }
    };

    countAll = async (
        data: any,
        filters: any,
        _searchFields: string[] = []
    ): Promise<number> => {
        const where = this.buildLogWhere(data, filters);
        // @ts-ignore
        return await prisma.project_material_logs.count({ where });
    };

    fetchAll = async (
        data: any,
        filters: any,
        searchFields: string[] = []
    ): Promise<any[]> => {
        const where = this.buildLogWhere(data, filters);

        // @ts-ignore
        return await prisma.project_material_logs.findMany({
            ...(data.limit ? { take: Number(data.limit) } : {}),
            ...(data.lastId ? { cursor: { id: data.lastId }, skip: 1 } : {}),
            where,
            include: {
                project: {
                    select: {
                        name: true
                    }
                },
                product: {
                    select: {
                        id: true,
                        name: true,
                        price: true,
                        size: true
                    }
                }
            },
            orderBy: [
                { date: "desc" as const },
                { createdAt: "desc" as const },
                { id: "desc" as const }
            ]
        });
    };

    fetchProjectSummaries = async (params: {
        limit?: number | undefined;
        offset: number;
        search?: string | undefined;
        productSearch?: string | undefined;
        projectId?: string | undefined;
        date?: string | undefined;
    }) => {
        const limit = params.limit && Number(params.limit) > 0 ? Number(params.limit) : null;
        const offset = Math.max(0, Number(params.offset) || 0);

        const conditions: Prisma.Sql[] = [Prisma.sql`1=1`];
        if (params.search?.trim()) {
            const pattern = `%${params.search.trim()}%`;
            conditions.push(Prisma.sql`LOWER(p.name) LIKE LOWER(${pattern})`);
        }
        if (params.productSearch?.trim()) {
            const pattern = `%${params.productSearch.trim()}%`;
            conditions.push(
                Prisma.sql`(LOWER(COALESCE(pr.name, '')) LIKE LOWER(${pattern}) OR LOWER(COALESCE(pr.size, '')) LIKE LOWER(${pattern}))`
            );
        }
        if (params.projectId?.trim()) {
            conditions.push(Prisma.sql`l.project_id = ${params.projectId.trim()}::uuid`);
        }
        if (params.date?.trim()) {
            conditions.push(
                Prisma.sql`to_char(l.date AT TIME ZONE 'UTC', 'YYYY-MM-DD') = ${params.date.trim()}`
            );
        }

        const whereSql = Prisma.join(conditions, " AND ");

        const limitSql = limit ? Prisma.sql`LIMIT ${limit} OFFSET ${offset}` : Prisma.empty;

        const [records, countRows] = await Promise.all([
            prisma.$queryRaw<
                Array<{
                    projectId: string;
                    projectName: string;
                    totalItems: number;
                    totalValue: number;
                    latestDate: Date;
                }>
            >(Prisma.sql`
                SELECT
                    p.id AS "projectId",
                    p.name AS "projectName",
                    COUNT(l.id)::int AS "totalItems",
                    COALESCE(SUM(l.quantity * COALESCE(pr.price, 0)), 0)::float AS "totalValue",
                    MAX(l.date) AS "latestDate"
                FROM project_material_logs l
                JOIN projects p ON p.id = l.project_id
                LEFT JOIN products pr ON pr.id = l.product_id
                WHERE ${whereSql}
                GROUP BY p.id, p.name
                ORDER BY MAX(l.date) DESC, p.name ASC, p.id ASC
                ${limitSql}
            `),
            prisma.$queryRaw<Array<{ total: number }>>(Prisma.sql`
                SELECT COUNT(*)::int AS total
                FROM (
                    SELECT p.id
                    FROM project_material_logs l
                    JOIN projects p ON p.id = l.project_id
                    LEFT JOIN products pr ON pr.id = l.product_id
                    WHERE ${whereSql}
                    GROUP BY p.id
                ) sub
            `),
        ]);

        const total = countRows[0]?.total ?? 0;
        const nextOffset = limit && offset + records.length < total ? offset + records.length : null;
        return { records, total, nextOffset };
    };

    fetchDateSummaries = async (params: {
        projectId: string;
        limit?: number | undefined;
        offset: number;
        date?: string | undefined;
        productSearch?: string | undefined;
    }) => {
        const limit = params.limit && Number(params.limit) > 0 ? Number(params.limit) : null;
        const offset = Math.max(0, Number(params.offset) || 0);

        const conditions: Prisma.Sql[] = [
            Prisma.sql`l.project_id = ${params.projectId.trim()}::uuid`,
        ];
        if (params.date?.trim()) {
            conditions.push(
                Prisma.sql`to_char(l.date AT TIME ZONE 'UTC', 'YYYY-MM-DD') = ${params.date.trim()}`
            );
        }
        if (params.productSearch?.trim()) {
            const pattern = `%${params.productSearch.trim()}%`;
            conditions.push(
                Prisma.sql`(LOWER(COALESCE(pr.name, '')) LIKE LOWER(${pattern}) OR LOWER(COALESCE(pr.size, '')) LIKE LOWER(${pattern}))`
            );
        }

        const whereSql = Prisma.join(conditions, " AND ");

        const limitSql = limit ? Prisma.sql`LIMIT ${limit} OFFSET ${offset}` : Prisma.empty;

        const [records, countRows] = await Promise.all([
            prisma.$queryRaw<
                Array<{
                    date: string;
                    projectId: string;
                    projectName: string;
                    totalItems: number;
                    totalValue: number;
                }>
            >(Prisma.sql`
                SELECT
                    to_char(l.date AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "date",
                    p.id AS "projectId",
                    p.name AS "projectName",
                    COUNT(l.id)::int AS "totalItems",
                    COALESCE(SUM(l.quantity * COALESCE(pr.price, 0)), 0)::float AS "totalValue"
                FROM project_material_logs l
                JOIN projects p ON p.id = l.project_id
                LEFT JOIN products pr ON pr.id = l.product_id
                WHERE ${whereSql}
                GROUP BY to_char(l.date AT TIME ZONE 'UTC', 'YYYY-MM-DD'), p.id, p.name
                ORDER BY to_char(l.date AT TIME ZONE 'UTC', 'YYYY-MM-DD') DESC
                ${limitSql}
            `),
            prisma.$queryRaw<Array<{ total: number }>>(Prisma.sql`
                SELECT COUNT(*)::int AS total
                FROM (
                    SELECT to_char(l.date AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS d
                    FROM project_material_logs l
                    LEFT JOIN products pr ON pr.id = l.product_id
                    WHERE ${whereSql}
                    GROUP BY d
                ) sub
            `),
        ]);

        const total = countRows[0]?.total ?? 0;
        const nextOffset = limit && offset + records.length < total ? offset + records.length : null;
        return { records, total, nextOffset };
    };
}

export { ProjectMaterialLogRepository };
