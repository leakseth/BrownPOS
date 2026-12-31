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
public class SaleResponse {

    private Long id;
    private String orderNumber;
    private Long customerId;
    private String customerName;
    private Long cashierId;
    private String cashierName;
    private Long cashSessionId;
    private BigDecimal subtotal;
    private BigDecimal tax;
    private BigDecimal discount;
    private BigDecimal total;
    private BigDecimal paidAmount;
    private BigDecimal changeAmount;
    private BigDecimal refundedTotal;
    private String status;
    private String paymentMethod;
    private String orderType;
    private String tableNumber;
    private Integer queueNumber;
    private String fulfillmentStatus;
    private LocalDateTime fulfilledAt;
    private String note;
    private LocalDateTime saleDate;
    private List<SaleItemResponse> items;
    private List<PaymentTransactionResponse> paymentTransactions;
}
