import type { ProjectMaterialLog, ProjectMaterialLogData } from "../dto/projectMaterialLog.dto.js";
import type { ProjectMaterialLogRepository } from "../repository/projectMaterialLog.repository.js";
import { BaseService } from "./base.service.js";

class ProjectMaterialLogService extends BaseService<ProjectMaterialLog, ProjectMaterialLogData, ProjectMaterialLogRepository> {
    constructor(methods: ProjectMaterialLogRepository){
        super(methods, "PROJECT_MATERIAL_LOG");
    }

    fetchProjectSummaries = async (params: {
        limit?: number | undefined;
        offset: number;
        search?: string | undefined;
        productSearch?: string | undefined;
        projectId?: string | undefined;
        date?: string | undefined;
    }) => {
        return await this.method.fetchProjectSummaries(params);
    };

    fetchDateSummaries = async (params: {
        projectId: string;
        limit?: number | undefined;
        offset: number;
        date?: string | undefined;
        productSearch?: string | undefined;
    }) => {
        return await this.method.fetchDateSummaries(params);
    };
}

export { ProjectMaterialLogService };
