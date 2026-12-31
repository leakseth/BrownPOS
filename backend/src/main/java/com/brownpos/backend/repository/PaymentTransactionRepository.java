package com.brownpos.backend.repository;

import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.PaymentTransactionStatus;
import com.brownpos.backend.entity.SaleStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    List<PaymentTransaction> findBySaleId(Long saleId);

    Optional<PaymentTransaction> findFirstByExternalTransactionIdOrderByPaidAtDesc(String externalTransactionId);

    boolean existsByExternalTransactionIdAndSaleStatusNot(String externalTransactionId, SaleStatus status);

    Optional<PaymentTransaction> findFirstByReferenceNumberOrderByPaidAtDesc(String referenceNumber);

    List<PaymentTransaction> findByPaymentMethodAndStatusAndPaidAtBetween(
            PaymentMethod paymentMethod,
            PaymentTransactionStatus status,
            LocalDateTime start,
            LocalDateTime end
    );

    @Query("""
            SELECT
                pt.paymentMethod AS paymentMethod,
                COALESCE(SUM(pt.amount - pt.changeAmount), 0) AS totalAmount
            FROM PaymentTransaction pt
            JOIN pt.sale s
            WHERE pt.paidAt BETWEEN :start AND :end
              AND pt.status = com.brownpos.backend.entity.PaymentTransactionStatus.SUCCESS
              AND s.status <> com.brownpos.backend.entity.SaleStatus.VOIDED
            GROUP BY pt.paymentMethod
            """)
    List<PaymentMethodTotalView> sumNetSalesByPaymentMethod(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end
    );

    interface PaymentMethodTotalView {
        PaymentMethod getPaymentMethod();

        BigDecimal getTotalAmount();
    }
}
