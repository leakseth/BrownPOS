package com.brownpos.backend.controller;

import com.brownpos.backend.dto.ApiResponse;
import com.brownpos.backend.dto.HeldOrderRequest;
import com.brownpos.backend.dto.HeldOrderResponse;
import com.brownpos.backend.service.HeldOrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/held-orders")
@RequiredArgsConstructor
public class HeldOrderController {

    private final HeldOrderService heldOrderService;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<List<HeldOrderResponse>> getAll() {
        return ResponseEntity.ok(heldOrderService.getAllHeldOrders());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<HeldOrderResponse> create(
            @Valid @RequestBody HeldOrderRequest request,
            Authentication authentication
    ) {
        HeldOrderResponse created = heldOrderService.createHeldOrder(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id, Authentication authentication) {
        heldOrderService.deleteHeldOrder(id, authentication.getName());
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .message("Held order removed successfully.")
                .build());
    }
}
