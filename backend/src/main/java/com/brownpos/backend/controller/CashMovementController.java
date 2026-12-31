package com.brownpos.backend.controller;

import com.brownpos.backend.dto.CashMovementRequest;
import com.brownpos.backend.dto.CashMovementResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.CashMovementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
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
@RequestMapping("/api/cash-movements")
@RequiredArgsConstructor
public class CashMovementController {

    private final CashMovementService cashMovementService;
    private final UserRepository userRepository;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<PageResponse<CashMovementResponse>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Long cashSessionId,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            Authentication authentication
    ) {
        Long scopedCashierId = null;
        boolean isCashier = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CASHIER".equals(authority.getAuthority()));
        if (isCashier) {
            scopedCashierId = userRepository.findByEmailIgnoreCase(authentication.getName())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found"))
                    .getId();
        }
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(cashMovementService.getCashMovements(pageable, cashSessionId, scopedCashierId, type, from, to));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<CashMovementResponse> create(
            @Valid @RequestBody CashMovementRequest request,
            Authentication authentication
    ) {
        CashMovementResponse response = cashMovementService.createCashMovement(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
