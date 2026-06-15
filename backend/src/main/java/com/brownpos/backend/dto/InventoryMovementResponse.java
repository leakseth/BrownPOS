package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InventoryMovementResponse {

    private Long id;
    private Long productId;
    private String productName;
    private String movementType;
    private Integer quantity;
    private Integer stockBefore;
    private Integer stockAfter;
    private String referenceType;
    private Long referenceId;
    private String reason;
    private Long saleId;
    private Long createdById;
    private String createdByName;
    private LocalDateTime createdAt;
}
