package com.brownpos.backend.entity;

import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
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
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "sales")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Sale {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true, length = 50)
    private String orderNumber;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "customer_id")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Customer customer;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "sold_by", nullable = false)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private User soldBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cash_session_id")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private CashSession cashSession;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal tax;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal discount;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total;

    @Column(name = "paid_amount", nullable = false, precision = 12, scale = 2)
    @Default
    private BigDecimal paidAmount = BigDecimal.ZERO;

    @Column(name = "change_amount", nullable = false, precision = 12, scale = 2)
    @Default
    private BigDecimal changeAmount = BigDecimal.ZERO;

    @Column(name = "refunded_total", nullable = false, precision = 12, scale = 2)
    @Default
    private BigDecimal refundedTotal = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Default
    private SaleStatus status = SaleStatus.COMPLETED;

    @Column(name = "void_reason", length = 255)
    private String voidReason;

    @Column(name = "voided_at")
    private LocalDateTime voidedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    private PaymentMethod paymentMethod;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_type", nullable = false, length = 20)
    @Default
    private OrderType orderType = OrderType.TAKEAWAY;

    @Column(name = "table_number", length = 30)
    private String tableNumber;

    @Column(name = "queue_number")
    private Integer queueNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "fulfillment_status", nullable = false, length = 20)
    @Default
    private FulfillmentStatus fulfillmentStatus = FulfillmentStatus.NEW;

    @Column(name = "fulfilled_at")
    private LocalDateTime fulfilledAt;

    @Column(name = "note", length = 255)
    private String note;

    @Column(name = "sale_date", nullable = false)
    private LocalDateTime saleDate;

    @OneToMany(mappedBy = "sale", cascade = CascadeType.ALL, orphanRemoval = true)
    @Default
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private List<SaleItem> items = new ArrayList<>();

    @OneToOne(mappedBy = "sale", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Payment payment;

    @OneToMany(mappedBy = "sale", cascade = CascadeType.ALL, orphanRemoval = true)
    @Default
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private List<PaymentTransaction> paymentTransactions = new ArrayList<>();

    @OneToMany(mappedBy = "sale", cascade = CascadeType.ALL, orphanRemoval = true)
    @Default
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private List<Refund> refunds = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        if (saleDate == null) {
            saleDate = LocalDateTime.now();
        }
        if (paymentMethod == null) {
            paymentMethod = PaymentMethod.CASH;
        }
        if (orderType == null) {
            orderType = OrderType.TAKEAWAY;
        }
        if (fulfillmentStatus == null) {
            fulfillmentStatus = FulfillmentStatus.NEW;
        }
        if (status == null) {
            status = SaleStatus.COMPLETED;
        }
        if (paidAmount == null) {
            paidAmount = BigDecimal.ZERO;
        }
        if (changeAmount == null) {
            changeAmount = BigDecimal.ZERO;
        }
        if (refundedTotal == null) {
            refundedTotal = BigDecimal.ZERO;
        }
    }

    public void addItem(SaleItem item) {
        items.add(item);
        item.setSale(this);
    }

    public void addPaymentTransaction(PaymentTransaction transaction) {
        paymentTransactions.add(transaction);
        transaction.setSale(this);
    }

    public void addRefund(Refund refund) {
        refunds.add(refund);
        refund.setSale(this);
    }
}
