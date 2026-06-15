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
public class RefundResponse {

    private Long id;
    private String refundNumber;
    private Long saleId;
    private Long customerId;
    private BigDecimal refundTotal;
    private String status;
    private String reason;
    private LocalDateTime refundDate;
    private Long refundedById;
    private String refundedByName;
    private List<RefundItemResponse> items;
}
