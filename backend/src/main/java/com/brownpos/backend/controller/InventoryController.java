package com.brownpos.backend.controller;

import com.brownpos.backend.dto.ApiResponse;
import com.brownpos.backend.dto.InventoryAdjustmentRequest;
import com.brownpos.backend.dto.InventoryMovementResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.service.InventoryMovementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryMovementService inventoryMovementService;

    @PostMapping("/adjustments")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> adjustInventory(
            @Valid @RequestBody InventoryAdjustmentRequest request,
            Authentication authentication
    ) {
        inventoryMovementService.adjustInventory(request, authentication.getName());
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .message("Inventory adjusted successfully.")
                .build());
    }

    @GetMapping("/movements")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<PageResponse<InventoryMovementResponse>> getMovements(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(inventoryMovementService.getMovements(pageable, productId, type, from, to));
    }
}
