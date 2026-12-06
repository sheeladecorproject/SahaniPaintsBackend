import type { Request, Response } from "express";
import type { ReportService } from "../service/report.service.js";
import { ApiResponse } from "../utils/api.utils.js";

class ReportController {
    constructor(private ReportService: ReportService) {}

    private extractDateParams(req: Request) {
        return {
            ...(req.query.startDate && { startDate: req.query.startDate.toString() }),
            ...(req.query.endDate && { endDate: req.query.endDate.toString() }),
        };
    }

    private canAccessPerformanceAnalytics(req: Request): boolean {
        if (req.user?.role === "ADMIN") return true;
        return Array.isArray(req.user?.access) && req.user.access.includes("performance-analytics");
    }

    fetchDashData = async (req: Request, res: Response) => {
        const data: any = await this.ReportService.fetchDashData(this.extractDateParams(req));
        if (!this.canAccessPerformanceAnalytics(req)) {
            return ApiResponse.success(res, "Dashboard statistics fetched successfully", [{
                totalProjects: data?.[0]?.totalProjects ?? 0,
                totalRevenue: 0,
                totalPayments: 0,
                totalDue: 0,
            }]);
        }
        return ApiResponse.success(res, "Dashboard statistics fetched successfully", data);
    };

    getCardDetails = async (req: Request, res: Response) => {
        const allowedTypes = ["running-projects", "total-value", "revenue-received", "revenue-due"];
        let cardType = req.query.cardType?.toString() || "running-projects";
        if (!allowedTypes.includes(cardType)) {
            cardType = "running-projects";
        }

        if (!this.canAccessPerformanceAnalytics(req)) {
            if (cardType !== "running-projects") {
                return ApiResponse.error(res, "Access denied. Financial data requires Performance Analytics permission.", 403);
            }
            const data: any = await this.ReportService.getCardDetails({
                cardType: "running-projects",
                allTime: req.query.allTime === "true" || req.query.allTime === "1",
                ...this.extractDateParams(req),
            });
            if (data?.summary) {
                data.summary.totalValuation = 0;
                data.summary.totalPaid = 0;
                data.summary.totalDue = 0;
            }
            if (Array.isArray(data?.items)) {
                data.items = data.items.map((it: any) => ({
                    ...it,
                    valuation: 0,
                    paid: 0,
                    due: 0,
                    agreedPrice: 0,
                    totalAmount: 0,
                }));
            }
            return ApiResponse.success(res, "Card details fetched successfully", data);
        }

        const data = await this.ReportService.getCardDetails({
            cardType,
            allTime: req.query.allTime === "true" || req.query.allTime === "1",
            ...this.extractDateParams(req),
        });
        return ApiResponse.success(res, "Card details fetched successfully", data);
    };

    getProjectsReport = async (req: Request, res: Response) => {
        if (req.user?.role !== "ADMIN") {
            return ApiResponse.error(res, "Access denied. Financial reports are only visible to admin.", 403);
        }
        const data = await this.ReportService.getProjectsReport(this.extractDateParams(req));
        return ApiResponse.success(res, "Projects report fetched successfully", data);
    };

    getPaymentsReport = async (req: Request, res: Response) => {
        if (req.user?.role !== "ADMIN") {
            return ApiResponse.error(res, "Access denied. Financial reports are only visible to admin.", 403);
        }
        const data = await this.ReportService.getPaymentsReport(this.extractDateParams(req));
        return ApiResponse.success(res, "Payments report fetched successfully", data);
    };

    getInteriorsReport = async (req: Request, res: Response) => {
        if (req.user?.role !== "ADMIN") {
            return ApiResponse.error(res, "Access denied. Financial reports are only visible to admin.", 403);
        }
        const data = await this.ReportService.getInteriorsReport(this.extractDateParams(req));
        return ApiResponse.success(res, "Interiors report fetched successfully", data);
    };

    getProductsReport = async (req: Request, res: Response) => {
        if (req.user?.role !== "ADMIN") {
            return ApiResponse.error(res, "Access denied. Financial reports are only visible to admin.", 403);
        }
        const data = await this.ReportService.getProductsReport(this.extractDateParams(req));
        return ApiResponse.success(res, "Products report fetched successfully", data);
    };
}

export { ReportController };
