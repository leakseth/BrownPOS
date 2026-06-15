package com.brownpos.backend.repository;

import com.brownpos.backend.entity.AbaQrPayment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AbaQrPaymentRepository extends JpaRepository<AbaQrPayment, Long> {

    Optional<AbaQrPayment> findFirstByAbaTransactionIdOrderByCreatedAtDesc(String abaTransactionId);

    Optional<AbaQrPayment> findFirstByMerchantRefNoOrderByCreatedAtDesc(String merchantRefNo);
}
