package com.brownpos.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.PositiveOrZero;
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
public class HeldOrderRequest {

    private String label;
    private String orderType;
    private String tableNumber;
    private Long customerId;

    @PositiveOrZero(message = "Tax rate cannot be negative.")
    private BigDecimal taxRate;

    private String discountType;

    @PositiveOrZero(message = "Discount cannot be negative.")
    private BigDecimal discountValue;

    private String note;

    @NotEmpty(message = "Held order must contain at least one item.")
    @Valid
    private List<HeldOrderItemDto> items;
}
