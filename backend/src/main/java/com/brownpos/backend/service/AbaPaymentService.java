package com.brownpos.backend.service;

import com.brownpos.backend.dto.AbaCallbackResponse;
import com.brownpos.backend.dto.AbaPaymentStatusResponse;
import com.brownpos.backend.dto.AbaQrRequest;
import com.brownpos.backend.dto.AbaQrResponse;

import java.math.BigDecimal;
import java.util.Map;

public interface AbaPaymentService {
    AbaQrResponse createQr(AbaQrRequest request, String actorEmail);

    AbaPaymentStatusResponse getStatus(String transactionId);

    AbaCallbackResponse handleCallback(Map<String, Object> payload, String callbackSignature);

    default AbaCallbackResponse handleCallback(Map<String, Object> payload, String rawBody, String callbackSignature) {
        return handleCallback(payload, callbackSignature);
    }

    AbaPaymentStatusResponse verifyPaymentForCheckout(String transactionId, BigDecimal expectedAmount);

    AbaPaymentStatusResponse simulateMockPayment(String transactionId, String targetStatus);
}
