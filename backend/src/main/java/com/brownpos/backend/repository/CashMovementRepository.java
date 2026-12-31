package com.brownpos.backend.repository;

import com.brownpos.backend.entity.CashMovement;
import com.brownpos.backend.entity.CashMovementType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface CashMovementRepository extends JpaRepository<CashMovement, Long> {

    @Query("""
            SELECT m FROM CashMovement m
            WHERE (:cashSessionId IS NULL OR m.cashSession.id = :cashSessionId)
              AND (:type IS NULL OR m.movementType = :type)
              AND (:fromDate IS NULL OR m.createdAt >= :fromDate)
              AND (:toDate IS NULL OR m.createdAt <= :toDate)
            """)
    Page<CashMovement> findCashMovements(
            @Param("cashSessionId") Long cashSessionId,
            @Param("type") CashMovementType type,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate,
            Pageable pageable
    );

    @Query("""
            SELECT m FROM CashMovement m
            WHERE (:cashSessionId IS NULL OR m.cashSession.id = :cashSessionId)
              AND (:cashierId IS NULL OR m.cashSession.cashier.id = :cashierId)
              AND (:type IS NULL OR m.movementType = :type)
              AND (:fromDate IS NULL OR m.createdAt >= :fromDate)
              AND (:toDate IS NULL OR m.createdAt <= :toDate)
            """)
    Page<CashMovement> findCashMovementsForCashier(
            @Param("cashSessionId") Long cashSessionId,
            @Param("cashierId") Long cashierId,
            @Param("type") CashMovementType type,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate,
            Pageable pageable
    );

    @Query("""
            SELECT COALESCE(SUM(m.amount), 0) FROM CashMovement m
            WHERE m.cashSession.id = :cashSessionId
              AND m.movementType IN :types
            """)
    BigDecimal sumBySessionAndTypes(@Param("cashSessionId") Long cashSessionId, @Param("types") Iterable<CashMovementType> types);

    List<CashMovement> findByCashSessionIdOrderByCreatedAtAsc(Long cashSessionId);

    @Query("""
            SELECT COALESCE(SUM(m.amount), 0) FROM CashMovement m
            WHERE m.referenceType = :referenceType
              AND m.referenceId = :referenceId
              AND m.movementType IN :types
            """)
    BigDecimal sumByReferenceAndTypes(
            @Param("referenceType") String referenceType,
            @Param("referenceId") Long referenceId,
            @Param("types") Iterable<CashMovementType> types
    );
}
