package com.brownpos.backend.controller;

import com.brownpos.backend.dto.CashSessionResponse;
import com.brownpos.backend.dto.CloseCashSessionRequest;
import com.brownpos.backend.dto.OpenCashSessionRequest;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.CashSessionService;
import com.brownpos.backend.service.StoreSettingService;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/cash-sessions")
@RequiredArgsConstructor
public class CashSessionController {

    private final CashSessionService cashSessionService;
    private final UserRepository userRepository;
    private final StoreSettingService storeSettingService;

    @PostMapping("/open")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<CashSessionResponse> open(
            @Valid @RequestBody OpenCashSessionRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(cashSessionService.openSession(request, authentication.getName()));
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<CashSessionResponse> close(
            @PathVariable Long id,
            @Valid @RequestBody CloseCashSessionRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(cashSessionService.closeSession(id, request, authentication.getName()));
    }

    @GetMapping("/current")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<CashSessionResponse> current(Authentication authentication) {
        return ResponseEntity.ok(cashSessionService.getCurrentSession(authentication.getName()));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<PageResponse<CashSessionResponse>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Long cashierId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            Authentication authentication
    ) {
        boolean isCashier = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CASHIER".equals(authority.getAuthority()));
        if (isCashier) {
            cashierId = userRepository.findByEmailIgnoreCase(authentication.getName())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found"))
                    .getId();
        }
        boolean hideOpenExpected = isCashier && storeSettingService.isBlindCashCloseEnabled();
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "openedAt"));
        return ResponseEntity.ok(cashSessionService.getSessions(pageable, cashierId, status, from, to, hideOpenExpected));
    }
}
