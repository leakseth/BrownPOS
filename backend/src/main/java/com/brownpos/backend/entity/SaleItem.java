package com.brownpos.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

import java.math.BigDecimal;

@Entity
@Table(name = "sale_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SaleItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sale_id", nullable = false)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Sale sale;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "product_id", nullable = false)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Product product;

    @Column(name = "product_name_snapshot", nullable = false, length = 120)
    private String productNameSnapshot;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(nullable = false)
    private Integer quantity;

    @Column(name = "refunded_quantity", nullable = false)
    @Builder.Default
    private Integer refundedQuantity = 0;

    @Column(name = "line_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal lineTotal;

    @Column(name = "item_note", length = 255)
    private String itemNote;

    @Column(name = "modifiers_summary", length = 500)
    private String modifiersSummary;

    @Column(name = "modifiers_price_delta", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal modifiersPriceDelta = BigDecimal.ZERO;

    @Column(name = "cost_price_snapshot", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal costPriceSnapshot = BigDecimal.ZERO;

    @PrePersist
    public void prePersist() {
        if (refundedQuantity == null) {
            refundedQuantity = 0;
        }
        if (modifiersPriceDelta == null) {
            modifiersPriceDelta = BigDecimal.ZERO;
        }
        if (costPriceSnapshot == null) {
            costPriceSnapshot = BigDecimal.ZERO;
        }
    }
}
