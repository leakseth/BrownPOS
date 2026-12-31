package com.brownpos.backend.service;

import com.brownpos.backend.dto.CashMovementRequest;
import com.brownpos.backend.dto.CashMovementResponse;
import com.brownpos.backend.dto.PageResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;

public interface CashMovementService {
    PageResponse<CashMovementResponse> getCashMovements(
            Pageable pageable,
            Long cashSessionId,
            String type,
            LocalDateTime from,
            LocalDateTime to
    );

    default PageResponse<CashMovementResponse> getCashMovements(
            Pageable pageable,
            Long cashSessionId,
            Long cashierId,
            String type,
            LocalDateTime from,
            LocalDateTime to
    ) {
        return getCashMovements(pageable, cashSessionId, type, from, to);
    }

    CashMovementResponse createCashMovement(CashMovementRequest request, String actorEmail);
}
