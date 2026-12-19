import type { Request, Response } from "express";
import { ControllerMessages } from "../constants/controller.messages.js";
import type { ProjectMaterialLogService } from "../service/projectMaterialLog.service.js";
import { logger } from "../utils/logger.util.js";
import { BaseController } from "./base.controller.js";
import { ApiResponse } from "../utils/api.utils.js";

const controllerMessages = new ControllerMessages("PROJECT_MATERIAL_LOG");

class ProjectMaterialLogController extends BaseController<ProjectMaterialLogService> {
    constructor(service: ProjectMaterialLogService) {
        super(service, "PROJECT_MATERIAL_LOG");
    }

    fetchAll = async (req: Request, res: Response) => {
        logger.http(controllerMessages.FETCHALL.req, {
            ip: req.ip,
            userId: req.user?.id ?? "NA"
        });

        const logs = await this.service.fetchAll(
            this.getPagination(req),
            {
                projectId: req.query.projectId?.toString(),
                date: req.query.date?.toString(),
                productId: req.query.productId?.toString()
            },
            []
        );

        return ApiResponse.success(res, controllerMessages.FETCHALL.res, logs);
    }

    fetchProjectSummaries = async (req: Request, res: Response) => {
        logger.http(controllerMessages.FETCHALL.req, {
            ip: req.ip,
            userId: req.user?.id ?? "NA",
            summary: "projects"
        });

        const result = await this.service.fetchProjectSummaries({
            ...(req.query.limit ? { limit: Number(req.query.limit) } : {}),
            offset: Number(req.query.offset) || 0,
            search: req.query.search?.toString(),
            productSearch: req.query.productSearch?.toString(),
            projectId: req.query.projectId?.toString(),
            date: req.query.date?.toString(),
        });

        const isAdmin = req.user?.role === "ADMIN";
        const records = isAdmin
            ? result.records
            : result.records.map(({ totalValue: _omit, ...rest }) => rest);

        return ApiResponse.success(res, controllerMessages.FETCHALL.res, {
            ...result,
            records,
        });
    }

    fetchDateSummaries = async (req: Request, res: Response) => {
        logger.http(controllerMessages.FETCHALL.req, {
            ip: req.ip,
            userId: req.user?.id ?? "NA",
            summary: "dates"
        });

        const projectId = req.query.projectId?.toString();
        if (!projectId) {
            return ApiResponse.error(res, "projectId is required", 400);
        }

        const result = await this.service.fetchDateSummaries({
            projectId,
            ...(req.query.limit ? { limit: Number(req.query.limit) } : {}),
            offset: Number(req.query.offset) || 0,
            date: req.query.date?.toString(),
            productSearch: req.query.productSearch?.toString(),
        });

        const isAdmin = req.user?.role === "ADMIN";
        const records = isAdmin
            ? result.records
            : result.records.map(({ totalValue: _omit, ...rest }) => rest);

        return ApiResponse.success(res, controllerMessages.FETCHALL.res, {
            ...result,
            records,
        });
    }
}

export { ProjectMaterialLogController };
