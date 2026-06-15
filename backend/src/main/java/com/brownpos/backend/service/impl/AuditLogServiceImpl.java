package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.AuditLogResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.AuditLog;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.repository.AuditLogRepository;
import com.brownpos.backend.service.AuditLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuditLogServiceImpl implements AuditLogService {

    private final AuditLogRepository auditLogRepository;

    @Override
    @Transactional
    public void log(User user, String action, String entityType, String entityId, String description, String ipAddress, String userAgent) {
        AuditLog log = AuditLog.builder()
                .user(user)
                .action(action)
                .entityType(entityType)
                .entityId(entityId)
                .description(description)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .build();
        auditLogRepository.save(log);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getAuditLogs(Pageable pageable, Long userId, String action, String entityType, LocalDateTime from, LocalDateTime to) {
        String normalizedAction = StringUtils.hasText(action) ? action.trim() : null;
        String normalizedEntityType = StringUtils.hasText(entityType) ? entityType.trim() : null;

        Page<AuditLog> page = auditLogRepository.findAuditLogs(
                userId,
                normalizedAction,
                normalizedEntityType,
                from,
                to,
                pageable
        );

        Page<AuditLogResponse> mapped = page.map(log -> AuditLogResponse.builder()
                .id(log.getId())
                .userId(log.getUser() != null ? log.getUser().getId() : null)
                .userName(log.getUser() != null ? log.getUser().getName() : null)
                .action(log.getAction())
                .entityType(log.getEntityType())
                .entityId(log.getEntityId())
                .description(log.getDescription())
                .ipAddress(log.getIpAddress())
                .userAgent(log.getUserAgent())
                .createdAt(log.getCreatedAt())
                .build());

        return PageResponse.from(mapped);
    }
}
