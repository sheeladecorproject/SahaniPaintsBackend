import type { InteriorPayment, InteriorPaymentData } from "../dto/interiorPayment.dto.js";
import type { InteriorPaymentRepository } from "../repository/interiorPayment.repository.js";
import { BaseService } from "./base.service.js";

class InteriorPaymentService extends BaseService<InteriorPayment, InteriorPaymentData, InteriorPaymentRepository> {
    constructor(methods: InteriorPaymentRepository) {
        super(methods, "INTERIOR_PAYMENT");
    }
}

export { InteriorPaymentService };
