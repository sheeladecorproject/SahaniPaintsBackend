import express from "express";
import { GeneralFactory } from "../factory/general.factory.js";
import { InteriorPaymentRepository } from "../repository/interiorPayment.repository.js";
import { InteriorPaymentService } from "../service/interiorPayment.service.js";
import { InteriorPaymentController } from "../controller/interiorPayment.controller.js";
import { errorHandler } from "../factory/error.factory.js";

const router = express.Router();
const controller = GeneralFactory.create(
    InteriorPaymentRepository,
    InteriorPaymentService,
    InteriorPaymentController
);

router.get("/:id", errorHandler.wrapper(controller.fetch));
router.get("/", errorHandler.wrapper(controller.fetchAll));
router.post("/bulk", errorHandler.wrapper(controller.createMany));
router.post("/", errorHandler.wrapper(controller.create));
router.patch("/:id", errorHandler.wrapper(controller.update));
router.delete("/:id", errorHandler.wrapper(controller.delete));

export { router as InteriorPaymentRouter };
