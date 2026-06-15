package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AbaQrRequest {

    private Long saleDraftId;

    private String orderNumber;

    private String merchantRefNo;

    @NotNull(message = "Amount is required.")
    @Positive(message = "Amount must be greater than zero.")
    private BigDecimal amount;

    private String currency;

    private String description;

    private String customerName;

    private String callbackUrl;

    private String returnDeeplink;

    private String customFields;

    private String payout;

    private String qrImageTemplate;
}
