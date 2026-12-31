package com.brownpos.backend.repository;

import com.brownpos.backend.entity.SaleItem;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface SaleItemRepository extends JpaRepository<SaleItem, Long> {

    @Query("""
            SELECT
                si.product.id AS productId,
                si.productNameSnapshot AS productName,
                COALESCE(SUM(si.quantity - si.refundedQuantity), 0) AS quantitySold,
                COALESCE(SUM((si.quantity - si.refundedQuantity) * si.price), 0) AS totalRevenue
            FROM SaleItem si
            JOIN si.sale s
            WHERE s.saleDate BETWEEN :start AND :end
              AND s.status <> com.brownpos.backend.entity.SaleStatus.VOIDED
            GROUP BY si.product.id, si.productNameSnapshot
            HAVING COALESCE(SUM(si.quantity - si.refundedQuantity), 0) > 0
            ORDER BY COALESCE(SUM(si.quantity - si.refundedQuantity), 0) DESC
            """)
    List<BestSellingProductView> findBestSellingProducts(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end,
            Pageable pageable
    );

    @Query("""
            SELECT COALESCE(SUM((si.quantity - si.refundedQuantity) * si.costPriceSnapshot), 0)
            FROM SaleItem si
            JOIN si.sale s
            WHERE s.saleDate BETWEEN :start AND :end
              AND s.status <> com.brownpos.backend.entity.SaleStatus.VOIDED
            """)
    BigDecimal sumNetCostBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end
    );

    interface BestSellingProductView {
        Long getProductId();

        String getProductName();

        Long getQuantitySold();

        BigDecimal getTotalRevenue();
    }
}
