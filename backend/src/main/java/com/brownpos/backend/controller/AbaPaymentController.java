package com.brownpos.backend.controller;

import com.brownpos.backend.dto.AbaCallbackResponse;
import com.brownpos.backend.dto.AbaPaymentStatusResponse;
import com.brownpos.backend.dto.AbaQrRequest;
import com.brownpos.backend.dto.AbaQrResponse;
import com.brownpos.backend.service.AbaPaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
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

    @PostMapping("/callback")
    public ResponseEntity<AbaCallbackResponse> callback(
            @RequestBody(required = false) Map<String, Object> payload,
            @RequestHeader(value = "X-PAYWAY-HMAC-SHA512", required = false) String callbackSignature
    ) {
        AbaCallbackResponse response = abaPaymentService.handleCallback(payload, callbackSignature);
        HttpStatus status = response.isSuccess() ? HttpStatus.ACCEPTED : HttpStatus.BAD_REQUEST;
        return ResponseEntity.status(status).body(response);
    }
}
