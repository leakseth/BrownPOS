package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AbaCallbackResponse {
    private boolean success;
    private String message;
    private String transactionId;
    private String merchantRefNo;
    private String paymentStatus;
}
