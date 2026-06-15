package com.brownpos.backend.controller;

import com.brownpos.backend.dto.CheckoutRequest;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.dto.RefundRequest;
import com.brownpos.backend.dto.RefundResponse;
import com.brownpos.backend.dto.SaleResponse;
import com.brownpos.backend.dto.VoidSaleRequest;
import com.brownpos.backend.exception.ForbiddenException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.SaleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/sales")
@RequiredArgsConstructor
public class SaleController {

    private final SaleService saleService;
    private final UserRepository userRepository;

    @PostMapping("/checkout")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<SaleResponse> checkout(@Valid @RequestBody CheckoutRequest request, Authentication authentication) {
        SaleResponse sale = saleService.checkout(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(sale);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<?> getAllSales(
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(required = false) Long cashierId,
            @RequestParam(required = false) String paymentMethod,
            @RequestParam(required = false) String status,
            Authentication authentication
    ) {
        boolean isCashier = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CASHIER".equals(authority.getAuthority()));

        if (isCashier) {
            cashierId = userRepository.findByEmailIgnoreCase(authentication.getName())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found"))
                    .getId();
        }

        if (page == null || size == null) {
            List<SaleResponse> sales = saleService.getAllSales();
            if (isCashier) {
                Long finalCashierId = cashierId;
                sales = sales.stream()
                        .filter(sale -> sale.getCashierId() != null && sale.getCashierId().equals(finalCashierId))
                        .toList();
            }
            return ResponseEntity.ok(sales);
        }
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "saleDate"));
        PageResponse<SaleResponse> response = saleService.getSales(pageable, from, to, cashierId, paymentMethod, status);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<SaleResponse> getSaleById(@PathVariable Long id, Authentication authentication) {
        SaleResponse response = saleService.getSaleById(id);
        boolean isCashier = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CASHIER".equals(authority.getAuthority()));
        if (isCashier) {
            Long currentUserId = userRepository.findByEmailIgnoreCase(authentication.getName())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found"))
                    .getId();
            if (!currentUserId.equals(response.getCashierId())) {
                throw new ForbiddenException("Cashier can only view own sales.");
            }
        }
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/void")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<SaleResponse> voidSale(
            @PathVariable Long id,
            @Valid @RequestBody VoidSaleRequest request,
            Authentication authentication
    ) {
        enforceCashierOwnSale(id, authentication);
        return ResponseEntity.ok(saleService.voidSale(id, request, authentication.getName()));
    }

    @PostMapping("/{id}/refund")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<RefundResponse> refundSale(
            @PathVariable Long id,
            @Valid @RequestBody RefundRequest request,
            Authentication authentication
    ) {
        enforceCashierOwnSale(id, authentication);
        return ResponseEntity.ok(saleService.refundSale(id, request, authentication.getName()));
    }

    private void enforceCashierOwnSale(Long saleId, Authentication authentication) {
        boolean isCashier = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CASHIER".equals(authority.getAuthority()));
        if (!isCashier) {
            return;
        }
        Long currentUserId = userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"))
                .getId();
        SaleResponse sale = saleService.getSaleById(saleId);
        if (!currentUserId.equals(sale.getCashierId())) {
            throw new ForbiddenException("Cashier can only modify own sales.");
        }
    }
}
