package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.InventoryAdjustmentRequest;
import com.brownpos.backend.dto.InventoryMovementResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.InventoryMovement;
import com.brownpos.backend.entity.InventoryMovementType;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ForbiddenException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.InventoryMovementRepository;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.InventoryMovementService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class InventoryMovementServiceImpl implements InventoryMovementService {

    private final InventoryMovementRepository inventoryMovementRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    @Override
    @Transactional
    public void recordSaleOut(Product product, int quantity, int stockBefore, int stockAfter, Sale sale, User createdBy) {
        saveMovement(product, InventoryMovementType.SALE, quantity, stockBefore, stockAfter,
                "SALE", sale != null ? sale.getId() : null, "Sold item", sale, createdBy);
    }

    @Override
    @Transactional
    public void recordRefundIn(Product product, int quantity, int stockBefore, int stockAfter, Sale sale, User createdBy, String reason) {
        saveMovement(product, InventoryMovementType.REFUND, quantity, stockBefore, stockAfter,
                "REFUND", sale != null ? sale.getId() : null, reason, sale, createdBy);
    }

    @Override
    @Transactional
    public void recordVoidRestore(Product product, int quantity, int stockBefore, int stockAfter, Sale sale, User createdBy, String reason) {
        saveMovement(product, InventoryMovementType.VOID_RESTORE, quantity, stockBefore, stockAfter,
                "VOID", sale != null ? sale.getId() : null, reason, sale, createdBy);
    }

    @Override
    @Transactional
    public void adjustInventory(InventoryAdjustmentRequest request, String actorEmail) {
        User actor = userRepository.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + actorEmail));
        if (actor.getRole().getName() != RoleName.ADMIN) {
            throw new ForbiddenException("Only ADMIN can adjust inventory.");
        }

        Product product = productRepository.findById(request.getProductId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + request.getProductId()));

        if (request.getQuantity() == null || request.getQuantity() <= 0) {
            throw new BadRequestException("Adjustment quantity must be greater than zero.");
        }

        String type = request.getAdjustmentType().trim().toUpperCase();
        String normalizedReason = StringUtils.hasText(request.getReason())
                ? request.getReason().trim()
                : "Manual stock adjustment";
        int before = product.getStockQuantity();
        int delta;
        if ("IN".equals(type)) {
            delta = request.getQuantity();
        } else if ("OUT".equals(type)) {
            delta = -request.getQuantity();
        } else {
            throw new BadRequestException("Adjustment type must be IN or OUT.");
        }

        int after = before + delta;
        if (after < 0) {
            throw new BadRequestException("Stock cannot go below zero.");
        }

        product.setStockQuantity(after);
        productRepository.save(product);

        saveMovement(
                product,
                InventoryMovementType.ADJUSTMENT,
                request.getQuantity(),
                before,
                after,
                "ADJUSTMENT",
                null,
                normalizedReason + " (" + type + ")",
                null,
                actor
        );

        auditLogService.log(
                actor,
                "INVENTORY_ADJUSTMENT",
                "PRODUCT",
                String.valueOf(product.getId()),
                "Adjusted stock for " + product.getName() + " by " + request.getQuantity() + " (" + type + ")",
                null,
                null
        );
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InventoryMovementResponse> getMovements(Pageable pageable, Long productId, String type, LocalDateTime from, LocalDateTime to) {
        InventoryMovementType movementType = null;
        if (StringUtils.hasText(type)) {
            try {
                movementType = InventoryMovementType.valueOf(type.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Invalid inventory movement type: " + type);
            }
        }

        Page<InventoryMovement> page = inventoryMovementRepository.findMovements(productId, movementType, from, to, pageable);
        Page<InventoryMovementResponse> mapped = page.map(this::toResponse);
        return PageResponse.from(mapped);
    }

    private void saveMovement(Product product,
                              InventoryMovementType movementType,
                              int quantity,
                              int stockBefore,
                              int stockAfter,
                              String referenceType,
                              Long referenceId,
                              String reason,
                              Sale sale,
                              User createdBy) {
        InventoryMovement movement = InventoryMovement.builder()
                .product(product)
                .movementType(movementType)
                .quantity(quantity)
                .stockBefore(stockBefore)
                .stockAfter(stockAfter)
                .referenceType(referenceType)
                .referenceId(referenceId)
                .reason(reason)
                .sale(sale)
                .createdBy(createdBy)
                .build();
        inventoryMovementRepository.save(movement);
    }

    private InventoryMovementResponse toResponse(InventoryMovement movement) {
        return InventoryMovementResponse.builder()
                .id(movement.getId())
                .productId(movement.getProduct().getId())
                .productName(movement.getProduct().getName())
                .movementType(movement.getMovementType().name())
                .quantity(movement.getQuantity())
                .stockBefore(movement.getStockBefore())
                .stockAfter(movement.getStockAfter())
                .referenceType(movement.getReferenceType())
                .referenceId(movement.getReferenceId())
                .reason(movement.getReason())
                .saleId(movement.getSale() != null ? movement.getSale().getId() : null)
                .createdById(movement.getCreatedBy() != null ? movement.getCreatedBy().getId() : null)
                .createdByName(movement.getCreatedBy() != null ? movement.getCreatedBy().getName() : null)
                .createdAt(movement.getCreatedAt())
                .build();
    }
}
