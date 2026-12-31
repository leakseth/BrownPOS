package com.brownpos.backend.repository;

import com.brownpos.backend.entity.FulfillmentStatus;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.SaleStatus;
import com.brownpos.backend.entity.PaymentMethod;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface SaleRepository extends JpaRepository<Sale, Long> {
    Optional<Sale> findByOrderNumber(String orderNumber);

    List<Sale> findTop10ByOrderBySaleDateDesc();

    @Query("SELECT COALESCE(SUM(s.total), 0) FROM Sale s WHERE s.saleDate BETWEEN :start AND :end")
    BigDecimal sumTotalSalesBetween(LocalDateTime start, LocalDateTime end);

    long countBySaleDateBetween(LocalDateTime start, LocalDateTime end);

    @Query("""
            SELECT COALESCE(SUM(s.total), 0) FROM Sale s
            WHERE s.saleDate BETWEEN :start AND :end
              AND s.status <> com.brownpos.backend.entity.SaleStatus.VOIDED
            """)
    BigDecimal sumNonVoidedSalesBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("""
            SELECT COUNT(s) FROM Sale s
            WHERE s.saleDate BETWEEN :start AND :end
              AND s.status <> com.brownpos.backend.entity.SaleStatus.VOIDED
            """)
    long countNonVoidedSalesBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("""
            SELECT s.saleDate AS saleDate, s.total AS total FROM Sale s
            WHERE s.saleDate BETWEEN :start AND :end
              AND s.status <> com.brownpos.backend.entity.SaleStatus.VOIDED
            """)
    List<SaleDateTotalView> findNonVoidedSaleDateTotalsBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end
    );

    interface SaleDateTotalView {
        LocalDateTime getSaleDate();

        BigDecimal getTotal();
    }

    @Query("SELECT COALESCE(MAX(s.queueNumber), 0) FROM Sale s WHERE s.saleDate BETWEEN :start AND :end")
    Integer findMaxQueueNumberBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("""
            SELECT s FROM Sale s
            WHERE s.status <> com.brownpos.backend.entity.SaleStatus.VOIDED
              AND s.fulfillmentStatus IN :statuses
              AND s.saleDate >= :since
            ORDER BY s.saleDate ASC
            """)
    List<Sale> findKitchenOrders(
            @Param("statuses") List<FulfillmentStatus> statuses,
            @Param("since") LocalDateTime since
    );

    @Query("""
            SELECT s FROM Sale s
            WHERE (:fromDate IS NULL OR s.saleDate >= :fromDate)
              AND (:toDate IS NULL OR s.saleDate <= :toDate)
              AND (:cashierId IS NULL OR s.soldBy.id = :cashierId)
              AND (:paymentMethod IS NULL OR s.paymentMethod = :paymentMethod)
              AND (:status IS NULL OR s.status = :status)
            """)
    Page<Sale> findSales(
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate,
            @Param("cashierId") Long cashierId,
            @Param("paymentMethod") PaymentMethod paymentMethod,
            @Param("status") SaleStatus status,
            Pageable pageable
    );
}
