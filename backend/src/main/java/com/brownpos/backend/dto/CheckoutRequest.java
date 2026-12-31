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
public class CheckoutRequest {

    private Long customerId;

    private Long cashSessionId;

    @NotEmpty(message = "Cart must contain at least one item.")
    @Valid
    private List<CheckoutItemRequest> items;

    @PositiveOrZero(message = "Tax rate cannot be negative.")
    private BigDecimal taxRate;

    @PositiveOrZero(message = "Discount cannot be negative.")
    private BigDecimal discount;

    // FIXED (default) or PERCENT
    private String discountType;

    // TAKEAWAY (default), DINE_IN, or DELIVERY
    private String orderType;

    private String tableNumber;

    // Optional held order ID to auto-clear when checked out.
    private Long heldOrderId;

    // Legacy single-payment mode support.
    private String paymentMethod;

    private String note;

    @Valid
    private List<PaymentRequest> payments;
}
