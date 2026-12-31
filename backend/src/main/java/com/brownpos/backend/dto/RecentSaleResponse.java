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
public class RecentSaleResponse {

    private Long id;
    private String orderNumber;
    private BigDecimal total;
    private String paymentMethod;
    private String status;
    private LocalDateTime saleDate;
}
