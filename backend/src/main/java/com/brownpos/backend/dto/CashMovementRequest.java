package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CashMovementRequest {

    private Long cashSessionId;

    @NotBlank(message = "Movement type is required.")
    private String movementType;

    @NotNull(message = "Amount is required.")
    private BigDecimal amount;

    private String referenceType;
    private Long referenceId;
    private String description;
}
