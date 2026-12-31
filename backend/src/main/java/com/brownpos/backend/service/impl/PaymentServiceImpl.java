package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.AbaPaymentStatusResponse;
import com.brownpos.backend.dto.CheckoutRequest;
import com.brownpos.backend.dto.PaymentRequest;
import com.brownpos.backend.entity.Payment;
import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.PaymentStatus;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.PaymentTransactionStatus;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.SaleStatus;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.repository.PaymentTransactionRepository;
import com.brownpos.backend.service.AbaPaymentService;
import com.brownpos.backend.service.PaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {

    private final AbaPaymentService abaPaymentService;
    private final PaymentTransactionRepository paymentTransactionRepository;

    @Override
    public PaymentMethod resolvePaymentMethod(String value) {
        if (!StringUtils.hasText(value)) {
            return PaymentMethod.CASH;
        }
        try {
            return PaymentMethod.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid payment method: " + value);
        }
    }

    @Override
    public List<PaymentTransaction> buildTransactions(CheckoutRequest request, User cashier, BigDecimal totalAmount) {
        List<PaymentTransaction> transactions = new ArrayList<>();

        if (request.getPayments() == null || request.getPayments().isEmpty()) {
            PaymentMethod legacyMethod = resolvePaymentMethod(request.getPaymentMethod());
            if (legacyMethod == PaymentMethod.ABA_QR) {
                throw new BadRequestException("Please confirm ABA payment and enter the ABA reference number.");
            }
            transactions.add(
                    PaymentTransaction.builder()
                            .paymentMethod(legacyMethod)
                            .amount(totalAmount)
                            .receivedAmount(legacyMethod == PaymentMethod.CASH ? totalAmount : null)
                            .changeAmount(BigDecimal.ZERO)
                            .status(PaymentTransactionStatus.SUCCESS)
                            .paymentStatus(PaymentStatus.PAID)
                            .confirmed(Boolean.TRUE)
                            .recordedBy(cashier)
                            .build()
            );
            return transactions;
        }

        BigDecimal normalizedTotal = totalAmount.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalTendered = BigDecimal.ZERO;
        BigDecimal totalCashTendered = BigDecimal.ZERO;
        BigDecimal totalNonCashTendered = BigDecimal.ZERO;
        List<PaymentTransaction> cashTransactions = new ArrayList<>();
        Set<String> seenExternalTransactionIds = new HashSet<>();

        for (PaymentRequest paymentRequest : request.getPayments()) {
            PaymentMethod method = resolvePaymentMethod(paymentRequest.getPaymentMethod());
            BigDecimal amount = normalizePositiveAmount(paymentRequest.getAmount(), "Payment amount must be greater than zero.");
            BigDecimal received = paymentRequest.getReceivedAmount() == null
                    ? amount
                    : paymentRequest.getReceivedAmount().setScale(2, RoundingMode.HALF_UP);

            if (received.compareTo(BigDecimal.ZERO) < 0) {
                throw new BadRequestException("Received amount cannot be negative.");
            }

            if (method == PaymentMethod.CASH) {
                if (received.compareTo(amount) < 0) {
                    throw new BadRequestException("Cash received amount cannot be less than cash tender amount.");
                }
                totalCashTendered = totalCashTendered.add(amount);
            } else {
                if (paymentRequest.getChangeAmount() != null
                        && paymentRequest.getChangeAmount().setScale(2, RoundingMode.HALF_UP).compareTo(BigDecimal.ZERO) > 0) {
                    throw new BadRequestException("Non-cash payment cannot contain change.");
                }
                if (received.compareTo(amount) != 0) {
                    throw new BadRequestException("Non-cash received amount must equal payment amount.");
                }
                totalNonCashTendered = totalNonCashTendered.add(amount);
            }

            totalTendered = totalTendered.add(amount);

            String referenceNumber = resolveReferenceNumber(paymentRequest);
            String externalTransactionId = normalizeNullableText(paymentRequest.getExternalTransactionId());
            String provider = normalizeNullableText(paymentRequest.getProvider());
            Boolean confirmed = paymentRequest.getConfirmed();
            PaymentStatus paymentStatus = parsePaymentStatusNullable(paymentRequest.getPaymentStatus());
            PaymentTransactionStatus transactionStatus = PaymentTransactionStatus.SUCCESS;
            LocalDateTime verifiedAt = null;
            LocalDateTime expiresAt = paymentRequest.getExpiresAt();

            if (method == PaymentMethod.ABA_QR) {
                boolean sandboxTransaction = StringUtils.hasText(externalTransactionId);

                if (sandboxTransaction) {
                    if (!seenExternalTransactionIds.add(externalTransactionId)) {
                        throw new BadRequestException("Duplicate ABA transaction ID in the same checkout.");
                    }
                    if (paymentTransactionRepository.existsByExternalTransactionIdAndSaleStatusNot(
                            externalTransactionId,
                            SaleStatus.VOIDED
                    )) {
                        throw new BadRequestException("This ABA transaction has already been used for another sale.");
                    }
                    AbaPaymentStatusResponse verified = abaPaymentService.verifyPaymentForCheckout(externalTransactionId, amount);
                    if (!Boolean.TRUE.equals(verified.getPaid())) {
                        throw new BadRequestException("ABA payment is not completed yet.");
                    }
                    if (!StringUtils.hasText(referenceNumber)) {
                        referenceNumber = StringUtils.hasText(verified.getMerchantRefNo())
                                ? verified.getMerchantRefNo()
                                : externalTransactionId;
                    }
                    provider = StringUtils.hasText(provider) ? provider : (StringUtils.hasText(verified.getProvider()) ? verified.getProvider() : "ABA");
                    paymentStatus = PaymentStatus.PAID;
                    confirmed = Boolean.TRUE;
                    verifiedAt = verified.getVerifiedAt() != null ? verified.getVerifiedAt() : LocalDateTime.now();
                    if (expiresAt == null) {
                        expiresAt = verified.getPaidAt();
                    }
                } else {
                    if (!Boolean.TRUE.equals(confirmed) || !StringUtils.hasText(referenceNumber)) {
                        throw new BadRequestException("Please confirm ABA payment and enter the ABA reference number.");
                    }
                    if (paymentStatus != null && paymentStatus != PaymentStatus.PAID) {
                        throw new BadRequestException("ABA payment status must be PAID when payment is confirmed.");
                    }
                    provider = StringUtils.hasText(provider) ? provider : "ABA";
                    paymentStatus = PaymentStatus.PAID;
                    verifiedAt = LocalDateTime.now();
                }
            } else {
                if (paymentStatus == null) {
                    paymentStatus = PaymentStatus.PAID;
                }
                if (paymentStatus != PaymentStatus.PAID) {
                    throw new BadRequestException("Payment status must be PAID to complete checkout.");
                }
                if (confirmed == null) {
                    confirmed = Boolean.TRUE;
                }
            }

            PaymentTransaction transaction = PaymentTransaction.builder()
                    .paymentMethod(method)
                    .amount(amount)
                    .receivedAmount(received)
                    .changeAmount(BigDecimal.ZERO)
                    .status(transactionStatus)
                    .provider(provider)
                    .referenceNumber(referenceNumber)
                    .externalTransactionId(externalTransactionId)
                    .qrText(normalizeNullableText(paymentRequest.getQrText()))
                    .paymentStatus(paymentStatus)
                    .confirmed(confirmed)
                    .transactionReference(referenceNumber)
                    .note(paymentRequest.getNote())
                    .verifiedAt(verifiedAt)
                    .expiresAt(expiresAt)
                    .recordedBy(cashier)
                    .build();
            transactions.add(transaction);
            if (method == PaymentMethod.CASH) {
                cashTransactions.add(transaction);
            }
        }

        if (totalNonCashTendered.compareTo(normalizedTotal) > 0) {
            throw new BadRequestException("Non-cash payment cannot exceed sale total.");
        }

        if (totalTendered.compareTo(normalizedTotal) < 0) {
            throw new BadRequestException("Total payment amount is less than sale total.");
        }

        BigDecimal overpayment = totalTendered.subtract(normalizedTotal).setScale(2, RoundingMode.HALF_UP);
        if (overpayment.compareTo(BigDecimal.ZERO) > 0) {
            // Overpayment is allowed only when cash exists, so change can be physically returned.
            if (cashTransactions.isEmpty()) {
                throw new BadRequestException("Overpayment is allowed only when CASH payment is included.");
            }
            if (overpayment.compareTo(totalCashTendered) > 0) {
                throw new BadRequestException("Change amount cannot exceed total CASH tendered.");
            }
            // Keep one authoritative source of change in accounting by assigning it to the first cash line.
            cashTransactions.get(0).setChangeAmount(overpayment);
        }

        return transactions;
    }

    private BigDecimal normalizePositiveAmount(BigDecimal value, String message) {
        if (value == null) {
            throw new BadRequestException(message);
        }
        BigDecimal normalized = value.setScale(2, RoundingMode.HALF_UP);
        if (normalized.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException(message);
        }
        return normalized;
    }

    private String resolveReferenceNumber(PaymentRequest paymentRequest) {
        String referenceNumber = normalizeNullableText(paymentRequest.getReferenceNumber());
        if (StringUtils.hasText(referenceNumber)) {
            return referenceNumber;
        }
        return normalizeNullableText(paymentRequest.getTransactionReference());
    }

    private String normalizeNullableText(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }

    private PaymentStatus parsePaymentStatusNullable(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return PaymentStatus.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid payment status: " + value);
        }
    }

    @Override
    public Payment buildPayment(Sale sale, List<PaymentTransaction> transactions, BigDecimal totalAmount) {
        BigDecimal paidAmount = BigDecimal.ZERO;
        BigDecimal changeAmount = BigDecimal.ZERO;

        for (PaymentTransaction tx : transactions) {
            BigDecimal paidPiece = tx.getReceivedAmount() != null ? tx.getReceivedAmount() : tx.getAmount();
            paidAmount = paidAmount.add(paidPiece);
            changeAmount = changeAmount.add(tx.getChangeAmount() == null ? BigDecimal.ZERO : tx.getChangeAmount());
        }

        return Payment.builder()
                .sale(sale)
                .totalAmount(totalAmount.setScale(2, RoundingMode.HALF_UP))
                .paidAmount(paidAmount.setScale(2, RoundingMode.HALF_UP))
                .changeAmount(changeAmount.setScale(2, RoundingMode.HALF_UP))
                .paymentMethod(sale.getPaymentMethod())
                .paymentStatus(PaymentStatus.PAID)
                .build();
    }
}
