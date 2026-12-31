package com.brownpos.backend.controller;

import com.brownpos.backend.dto.SaleResponse;
import com.brownpos.backend.dto.UpdateFulfillmentStatusRequest;
import com.brownpos.backend.service.KitchenService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/kitchen")
@RequiredArgsConstructor
public class KitchenController {

    private final KitchenService kitchenService;

    @GetMapping("/orders")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<List<SaleResponse>> getOrders(
            @RequestParam(defaultValue = "false") boolean includeCompleted
    ) {
        return ResponseEntity.ok(kitchenService.getKitchenOrders(includeCompleted));
    }

    @RequestMapping(value = "/orders/{id}/status", method = {RequestMethod.PATCH, RequestMethod.PUT})
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<SaleResponse> updateOrderStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateFulfillmentStatusRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                kitchenService.updateFulfillmentStatus(id, request.getFulfillmentStatus(), authentication.getName())
        );
    }
}
