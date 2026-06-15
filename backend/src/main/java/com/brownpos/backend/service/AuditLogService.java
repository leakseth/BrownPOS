package com.brownpos.backend.service;

import com.brownpos.backend.dto.AuditLogResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.User;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;

public interface AuditLogService {
    void log(User user, String action, String entityType, String entityId, String description, String ipAddress, String userAgent);

    PageResponse<AuditLogResponse> getAuditLogs(Pageable pageable,
                                                Long userId,
                                                String action,
                                                String entityType,
                                                LocalDateTime from,
                                                LocalDateTime to);
}
