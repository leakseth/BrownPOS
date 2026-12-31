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
public class StoreSettingResponse {

    private String shopName;
    private String phone;
    private String address;
    private BigDecimal taxRate;
    private String receiptFooterMessage;
    private String currency;
    private BigDecimal exchangeRateKhr;
    private Boolean requireManagerPin;
    private Boolean blindCashClose;
    private String khqrAccountId;
    private String khqrMerchantName;
    private String khqrMerchantCity;
    private String khqrStaticPayload;
    private String logoUrl;
    private LocalDateTime updatedAt;
}
