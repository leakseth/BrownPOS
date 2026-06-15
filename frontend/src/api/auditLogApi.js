import api from "./axios";

export const auditLogApi = {
  getAuditLogs: (params) => api.get("/audit-logs", { params })
};

