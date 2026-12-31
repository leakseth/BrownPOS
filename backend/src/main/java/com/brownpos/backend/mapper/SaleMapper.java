package com.brownpos.backend.mapper;

import com.brownpos.backend.dto.SaleItemResponse;
import com.brownpos.backend.dto.SaleResponse;
import com.brownpos.backend.dto.PaymentTransactionResponse;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.SaleItem;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class SaleMapper {

    public SaleResponse toResponse(Sale sale) {
        List<SaleItemResponse> items = sale.getItems()
                .stream()
                .map(this::toItemResponse)
                .toList();

        List<PaymentTransactionResponse> transactions = sale.getPaymentTransactions()
                .stream()
                .map(this::toPaymentTransactionResponse)
                .toList();

        return SaleResponse.builder()
                .id(sale.getId())
                .orderNumber(sale.getOrderNumber())
                .customerId(sale.getCustomer() != null ? sale.getCustomer().getId() : null)
                .customerName(sale.getCustomer() != null ? sale.getCustomer().getName() : "Walk-in Customer")
                .cashierId(sale.getSoldBy().getId())
                .cashierName(sale.getSoldBy().getName())
                .cashSessionId(sale.getCashSession() != null ? sale.getCashSession().getId() : null)
                .subtotal(sale.getSubtotal())
                .tax(sale.getTax())
                .discount(sale.getDiscount())
                .total(sale.getTotal())
                .paidAmount(sale.getPaidAmount())
                .changeAmount(sale.getChangeAmount())
                .refundedTotal(sale.getRefundedTotal())
                .status(sale.getStatus().name())
                .paymentMethod(sale.getPaymentMethod().name())
                .orderType(sale.getOrderType() != null ? sale.getOrderType().name() : "TAKEAWAY")
                .tableNumber(sale.getTableNumber())
                .queueNumber(sale.getQueueNumber())
                .fulfillmentStatus(sale.getFulfillmentStatus() != null ? sale.getFulfillmentStatus().name() : "NEW")
                .fulfilledAt(sale.getFulfilledAt())
                .note(sale.getNote())
                .saleDate(sale.getSaleDate())
                .items(items)
                .paymentTransactions(transactions)
                .build();
    }

    private SaleItemResponse toItemResponse(SaleItem item) {
        return SaleItemResponse.builder()
                .id(item.getId())
                .productId(item.getProduct().getId())
                .productName(item.getProductNameSnapshot())
                .price(item.getPrice())
                .quantity(item.getQuantity())
                .refundedQuantity(item.getRefundedQuantity())
                .lineTotal(item.getLineTotal())
                .itemNote(item.getItemNote())
                .modifiersSummary(item.getModifiersSummary())
                .modifiersPriceDelta(item.getModifiersPriceDelta())
                .costPrice(item.getCostPriceSnapshot())
                .build();
    }

    private PaymentTransactionResponse toPaymentTransactionResponse(PaymentTransaction transaction) {
        return PaymentTransactionResponse.builder()
                .id(transaction.getId())
                .paymentMethod(transaction.getPaymentMethod().name())
                .amount(transaction.getAmount())
                .receivedAmount(transaction.getReceivedAmount())
                .changeAmount(transaction.getChangeAmount())
                .status(transaction.getStatus().name())
                .provider(transaction.getProvider())
                .referenceNumber(transaction.getReferenceNumber())
                .externalTransactionId(transaction.getExternalTransactionId())
                .qrText(transaction.getQrText())
                .paymentStatus(transaction.getPaymentStatus() != null ? transaction.getPaymentStatus().name() : null)
                .confirmed(transaction.getConfirmed())
                .transactionReference(transaction.getTransactionReference())
                .note(transaction.getNote())
                .paidAt(transaction.getPaidAt())
                .verifiedAt(transaction.getVerifiedAt())
                .expiresAt(transaction.getExpiresAt())
                .recordedById(transaction.getRecordedBy() != null ? transaction.getRecordedBy().getId() : null)
                .recordedByName(transaction.getRecordedBy() != null ? transaction.getRecordedBy().getName() : null)
                .build();
    }
}
