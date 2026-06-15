package com.brownpos.backend.dto;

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
public class RefundItemRequest {

    @NotNull(message = "Sale item ID is required.")
    private Long saleItemId;

    @NotNull(message = "Refund quantity is required.")
    @Positive(message = "Refund quantity must be greater than zero.")
    private Integer quantity;

    @Builder.Default
    private Boolean returnToStock = true;

    private String reason;
}
