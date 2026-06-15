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
public class PaymentTransactionResponse {

    private Long id;
    private String paymentMethod;
    private BigDecimal amount;
    private BigDecimal receivedAmount;
    private BigDecimal changeAmount;
    private String status;
    private String provider;
    private String referenceNumber;
    private String externalTransactionId;
    private String qrText;
    private String paymentStatus;
    private Boolean confirmed;
    private String transactionReference;
    private String note;
    private LocalDateTime paidAt;
    private LocalDateTime verifiedAt;
    private LocalDateTime expiresAt;
    private Long recordedById;
    private String recordedByName;
}
