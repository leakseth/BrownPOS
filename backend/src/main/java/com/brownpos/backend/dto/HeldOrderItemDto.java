package com.brownpos.backend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HeldOrderItemDto {

    @NotNull(message = "Product ID is required.")
    private Long productId;

    private String name;
    private String sku;
    private BigDecimal price;

    @NotNull(message = "Quantity is required.")
    @Min(value = 1, message = "Quantity must be at least 1.")
    private Integer quantity;

    private String itemNote;
    private List<Long> modifierOptionIds;
    private String modifiersSummary;
    private BigDecimal modifiersPriceDelta;
}
