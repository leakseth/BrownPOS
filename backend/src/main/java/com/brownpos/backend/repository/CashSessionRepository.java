package com.brownpos.backend.repository;

import com.brownpos.backend.entity.CashSession;
import com.brownpos.backend.entity.CashSessionStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface CashSessionRepository extends JpaRepository<CashSession, Long> {

    Optional<CashSession> findByCashierIdAndStatus(Long cashierId, CashSessionStatus status);

    @Query("""
            SELECT c FROM CashSession c
            WHERE (:cashierId IS NULL OR c.cashier.id = :cashierId)
              AND (:status IS NULL OR c.status = :status)
              AND (:fromDate IS NULL OR c.openedAt >= :fromDate)
              AND (:toDate IS NULL OR c.openedAt <= :toDate)
            """)
    Page<CashSession> findCashSessions(
            @Param("cashierId") Long cashierId,
            @Param("status") CashSessionStatus status,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate,
            Pageable pageable
    );
}
