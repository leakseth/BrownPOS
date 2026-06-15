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
public class AbaQrResponse {
    private boolean success;
    private String mode;
    private String message;
    private String provider;
    private String transactionId;
    private String merchantRefNo;
    private String qrText;
    private String qrImageUrl;
    private BigDecimal amount;
    private String currency;
    private String paymentStatus;
    private LocalDateTime expiresAt;
}
