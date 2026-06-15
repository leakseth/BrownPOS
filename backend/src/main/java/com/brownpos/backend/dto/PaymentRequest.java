package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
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
public class PaymentRequest {

    @NotBlank(message = "Payment method is required.")
    private String paymentMethod;

    @NotNull(message = "Payment amount is required.")
    @Positive(message = "Payment amount must be greater than zero.")
    private BigDecimal amount;

    @PositiveOrZero(message = "Received amount cannot be negative.")
    private BigDecimal receivedAmount;

    @PositiveOrZero(message = "Change amount cannot be negative.")
    private BigDecimal changeAmount;

    private String provider;

    private String referenceNumber;

    private String externalTransactionId;

    private String qrText;

    private LocalDateTime expiresAt;

    private String paymentStatus;

    private Boolean confirmed;

    // Backward-compatible field for older frontend payloads.
    private String transactionReference;

    private String note;
}
