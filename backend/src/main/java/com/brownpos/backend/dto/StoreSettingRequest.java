package com.brownpos.backend.dto;

import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StoreSettingRequest {

    private String shopName;
    private String phone;
    private String address;

    @PositiveOrZero(message = "Tax rate cannot be negative.")
    private BigDecimal taxRate;

    private String receiptFooterMessage;
    private String currency;

    @PositiveOrZero(message = "KHR exchange rate cannot be negative.")
    private BigDecimal exchangeRateKhr;

    private Boolean requireManagerPin;
    private Boolean blindCashClose;

    private String khqrAccountId;
    private String khqrMerchantName;
    private String khqrMerchantCity;
    private String khqrStaticPayload;

    private String logoUrl;
}
