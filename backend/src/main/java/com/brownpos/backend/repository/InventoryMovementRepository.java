package com.brownpos.backend.repository;

import com.brownpos.backend.entity.InventoryMovement;
import com.brownpos.backend.entity.InventoryMovementType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface InventoryMovementRepository extends JpaRepository<InventoryMovement, Long> {

    @Query("""
            SELECT m FROM InventoryMovement m
            WHERE (:productId IS NULL OR m.product.id = :productId)
              AND (:type IS NULL OR m.movementType = :type)
              AND (:fromDate IS NULL OR m.createdAt >= :fromDate)
              AND (:toDate IS NULL OR m.createdAt <= :toDate)
            """)
    Page<InventoryMovement> findMovements(
            @Param("productId") Long productId,
            @Param("type") InventoryMovementType type,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate,
            Pageable pageable
    );
}
