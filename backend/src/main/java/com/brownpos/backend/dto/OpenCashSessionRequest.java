package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OpenCashSessionRequest {

    @NotNull(message = "Opening amount is required.")
    @PositiveOrZero(message = "Opening amount cannot be negative.")
    private BigDecimal openingAmount;

    private String openingNote;
}
