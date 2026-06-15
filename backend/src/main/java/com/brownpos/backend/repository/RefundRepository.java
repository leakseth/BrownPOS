package com.brownpos.backend.repository;

import com.brownpos.backend.entity.Refund;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface RefundRepository extends JpaRepository<Refund, Long> {
    Optional<Refund> findByRefundNumber(String refundNumber);

    List<Refund> findBySaleId(Long saleId);

    @Query("""
            SELECT COALESCE(SUM(r.refundTotal), 0) FROM Refund r
            WHERE r.refundDate BETWEEN :start AND :end
              AND r.status <> com.brownpos.backend.entity.RefundStatus.CANCELLED
            """)
    BigDecimal sumRefundTotalBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
}
