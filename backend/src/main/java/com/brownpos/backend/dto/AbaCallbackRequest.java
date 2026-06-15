package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AbaCallbackRequest {
    private String transactionId;
    private String referenceNumber;
    private String paymentStatus;
    private String signature;
    private String approvalCode;
    private Map<String, Object> payload;
}
