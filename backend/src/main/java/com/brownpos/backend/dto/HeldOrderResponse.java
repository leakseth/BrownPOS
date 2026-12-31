package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HeldOrderResponse {

    private Long id;
    private String label;
    private String orderType;
    private String tableNumber;
    private Long customerId;
    private String customerName;
    private BigDecimal taxRate;
    private String discountType;
    private BigDecimal discountValue;
    private String note;
    private List<HeldOrderItemDto> items;
    private Integer totalItems;
    private BigDecimal estimatedTotal;
    private Long createdById;
    private String createdByName;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
