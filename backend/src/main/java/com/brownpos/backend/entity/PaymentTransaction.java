package com.brownpos.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Builder.Default;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "payment_transactions")
public class PaymentTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sale_id", nullable = false)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Sale sale;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    private PaymentMethod paymentMethod;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(name = "received_amount", precision = 12, scale = 2)
    private BigDecimal receivedAmount;

    @Column(name = "change_amount", nullable = false, precision = 12, scale = 2)
    @Default
    private BigDecimal changeAmount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Default
    private PaymentTransactionStatus status = PaymentTransactionStatus.SUCCESS;

    @Column(name = "transaction_reference", length = 100)
    private String transactionReference;

    @Column(length = 30)
    private String provider;

    @Column(name = "reference_number", length = 100)
    private String referenceNumber;

    @Column(name = "external_transaction_id", length = 120)
    private String externalTransactionId;

    @Column(name = "qr_text", columnDefinition = "TEXT")
    private String qrText;

    @Column(name = "callback_payload", columnDefinition = "TEXT")
    private String callbackPayload;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 30)
    @Default
    private PaymentStatus paymentStatus = PaymentStatus.PAID;

    @Column(nullable = false)
    @Default
    private Boolean confirmed = Boolean.TRUE;

    @Column(length = 255)
    private String note;

    @Column(name = "paid_at", nullable = false)
    private LocalDateTime paidAt;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recorded_by")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private User recordedBy;

    @PrePersist
    public void prePersist() {
        if (paidAt == null) {
            paidAt = LocalDateTime.now();
        }
        if (changeAmount == null) {
            changeAmount = BigDecimal.ZERO;
        }
        if (status == null) {
            status = PaymentTransactionStatus.SUCCESS;
        }
        if (paymentStatus == null) {
            paymentStatus = PaymentStatus.PAID;
        }
        if (confirmed == null) {
            confirmed = Boolean.TRUE;
        }
    }
}
