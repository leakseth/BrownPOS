package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CashMovementResponse {

    private Long id;
    private Long cashSessionId;
    private String movementType;
    private BigDecimal amount;
    private String referenceType;
    private Long referenceId;
    private String description;
    private Long createdById;
    private String createdByName;
    private LocalDateTime createdAt;
}
