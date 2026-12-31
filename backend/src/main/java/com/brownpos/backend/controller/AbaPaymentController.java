package com.brownpos.backend.controller;

import com.brownpos.backend.dto.AbaCallbackResponse;
import com.brownpos.backend.dto.AbaPaymentStatusResponse;
import com.brownpos.backend.dto.AbaQrRequest;
import com.brownpos.backend.dto.AbaQrResponse;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.service.AbaPaymentService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/payments/aba")
@RequiredArgsConstructor
public class AbaPaymentController {

    private final AbaPaymentService abaPaymentService;
    private final ObjectMapper objectMapper;

    @PostMapping("/create-qr")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<AbaQrResponse> createQr(
            @Valid @RequestBody AbaQrRequest request,
            Authentication authentication
    ) {
        String actorEmail = authentication != null ? authentication.getName() : "system";
        return ResponseEntity.ok(abaPaymentService.createQr(request, actorEmail));
    }

    @GetMapping("/{transactionId}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<AbaPaymentStatusResponse> getStatus(@PathVariable String transactionId) {
        return ResponseEntity.ok(abaPaymentService.getStatus(transactionId));
    }

    @PostMapping("/{transactionId}/mock-confirm")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<AbaPaymentStatusResponse> mockConfirm(
            @PathVariable String transactionId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        String status = body != null && body.get("status") != null ? String.valueOf(body.get("status")) : "PAID";
        return ResponseEntity.ok(abaPaymentService.simulateMockPayment(transactionId, status));
    }

    @PostMapping("/callback")
    public ResponseEntity<AbaCallbackResponse> callback(
            @RequestBody(required = false) String rawBody,
            @RequestHeader(value = "X-PAYWAY-HMAC-SHA512", required = false) String callbackSignature
    ) {
        Map<String, Object> payload = parseCallbackPayload(rawBody);
        AbaCallbackResponse response = abaPaymentService.handleCallback(payload, rawBody, callbackSignature);
        HttpStatus status = response.isSuccess() ? HttpStatus.ACCEPTED : HttpStatus.BAD_REQUEST;
        return ResponseEntity.status(status).body(response);
    }

    private Map<String, Object> parseCallbackPayload(String rawBody) {
        if (!StringUtils.hasText(rawBody)) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(rawBody, new TypeReference<>() {});
        } catch (Exception ex) {
            throw new BadRequestException("Invalid callback JSON payload.");
        }
    }
}
