import type { Request, Response } from "express";
import { ControllerMessages } from "../constants/controller.messages.js";
import type { InteriorPaymentService } from "../service/interiorPayment.service.js";
import { logger } from "../utils/logger.util.js";
import { BaseController } from "./base.controller.js";
import { ApiResponse } from "../utils/api.utils.js";

const controllerMessages = new ControllerMessages("INTERIOR_PAYMENT");

class InteriorPaymentController extends BaseController<InteriorPaymentService> {
    constructor(service: InteriorPaymentService) {
        super(service, "INTERIOR_PAYMENT");
    }

    fetchAll = async (req: Request, res: Response) => {
        logger.http(controllerMessages.FETCHALL.req, {
            ip: req.ip,
            userId: req.user?.id ?? "NA",
        });

        const logs = await this.service.fetchAll(
            this.getPagination(req),
            {
                interiorId: req.query.interiorId?.toString(),
                projectId: req.query.projectId?.toString(),
            },
            []
        );

        return ApiResponse.success(res, controllerMessages.FETCHALL.res, logs);
    };
}

export { InteriorPaymentController };
