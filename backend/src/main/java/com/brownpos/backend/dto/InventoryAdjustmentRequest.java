package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InventoryAdjustmentRequest {

    @NotNull(message = "Product ID is required.")
    private Long productId;

    @NotNull(message = "Adjustment quantity is required.")
    @Positive(message = "Adjustment quantity must be greater than zero.")
    private Integer quantity;

    @NotBlank(message = "Adjustment type is required (IN/OUT).")
    private String adjustmentType;

    @NotBlank(message = "Adjustment reason is required.")
    private String reason;
}
