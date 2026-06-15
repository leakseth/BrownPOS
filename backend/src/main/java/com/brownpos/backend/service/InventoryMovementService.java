package com.brownpos.backend.service;

import com.brownpos.backend.dto.InventoryAdjustmentRequest;
import com.brownpos.backend.dto.InventoryMovementResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.User;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;

public interface InventoryMovementService {
    void recordSaleOut(Product product, int quantity, int stockBefore, int stockAfter, Sale sale, User createdBy);

    void recordRefundIn(Product product, int quantity, int stockBefore, int stockAfter, Sale sale, User createdBy, String reason);

    void recordVoidRestore(Product product, int quantity, int stockBefore, int stockAfter, Sale sale, User createdBy, String reason);

    void adjustInventory(InventoryAdjustmentRequest request, String actorEmail);

    PageResponse<InventoryMovementResponse> getMovements(
            Pageable pageable,
            Long productId,
            String type,
            LocalDateTime from,
            LocalDateTime to
    );
}
