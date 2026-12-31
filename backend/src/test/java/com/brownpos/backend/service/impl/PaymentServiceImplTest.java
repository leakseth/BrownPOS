package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.AbaPaymentStatusResponse;
import com.brownpos.backend.dto.CheckoutRequest;
import com.brownpos.backend.dto.PaymentRequest;
import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.SaleStatus;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.repository.PaymentTransactionRepository;
import com.brownpos.backend.service.AbaPaymentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentServiceImplTest {

    @Mock
    private AbaPaymentService abaPaymentService;

    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;

    private PaymentServiceImpl paymentService;
    private final User cashier = User.builder().id(1L).name("Cashier").email("cashier@brownpos.com").build();

    @BeforeEach
    void setUp() {
        paymentService = new PaymentServiceImpl(abaPaymentService, paymentTransactionRepository);
    }

    @Test
    void shouldAllowCashOverpaymentAndCalculateChange() {
        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("CASH")
                                .amount(new BigDecimal("20.00"))
                                .build()
                ))
                .build();

        List<PaymentTransaction> result = paymentService.buildTransactions(request, cashier, new BigDecimal("10.00"));

        assertEquals(1, result.size());
        assertEquals(PaymentMethod.CASH, result.get(0).getPaymentMethod());
        assertEquals(new BigDecimal("10.00"), result.get(0).getChangeAmount());
    }

    @Test
    void shouldAllowSplitPaymentWithCashChange() {
        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("ABA_QR")
                                .amount(new BigDecimal("7.00"))
                                .referenceNumber("ABA-REF-001")
                                .confirmed(true)
                                .build(),
                        PaymentRequest.builder()
                                .paymentMethod("CASH")
                                .amount(new BigDecimal("5.00"))
                                .build()
                ))
                .build();

        List<PaymentTransaction> result = paymentService.buildTransactions(request, cashier, new BigDecimal("10.00"));

        PaymentTransaction cashTx = result.stream()
                .filter(tx -> tx.getPaymentMethod() == PaymentMethod.CASH)
                .findFirst()
                .orElseThrow();

        assertEquals(new BigDecimal("2.00"), cashTx.getChangeAmount());
    }

    @Test
    void manualAbaPaymentShouldStillWorkWithConfirmedReference() {
        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("ABA_QR")
                                .amount(new BigDecimal("10.00"))
                                .referenceNumber("ABA-MANUAL-001")
                                .confirmed(true)
                                .paymentStatus("PAID")
                                .build()
                ))
                .build();

        List<PaymentTransaction> result = paymentService.buildTransactions(request, cashier, new BigDecimal("10.00"));

        assertEquals(1, result.size());
        assertEquals(PaymentMethod.ABA_QR, result.get(0).getPaymentMethod());
        assertEquals("ABA-MANUAL-001", result.get(0).getReferenceNumber());
        assertEquals(Boolean.TRUE, result.get(0).getConfirmed());
    }

    @Test
    void shouldAllowSandboxAbaWhenVerifiedAsPaid() {
        when(abaPaymentService.verifyPaymentForCheckout(eq("ABA-SANDBOX-001"), any(BigDecimal.class)))
                .thenReturn(
                        AbaPaymentStatusResponse.builder()
                                .success(true)
                                .provider("ABA")
                                .transactionId("ABA-SANDBOX-001")
                                .paymentStatus("PAID")
                                .amount(new BigDecimal("10.00"))
                                .paid(true)
                                .verifiedAt(LocalDateTime.now())
                                .build()
                );

        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("ABA_QR")
                                .amount(new BigDecimal("10.00"))
                                .externalTransactionId("ABA-SANDBOX-001")
                                .confirmed(true)
                                .paymentStatus("PAID")
                                .build()
                ))
                .build();

        List<PaymentTransaction> result = paymentService.buildTransactions(request, cashier, new BigDecimal("10.00"));

        assertEquals(1, result.size());
        assertEquals("ABA-SANDBOX-001", result.get(0).getExternalTransactionId());
        assertEquals(Boolean.TRUE, result.get(0).getConfirmed());
    }

    @Test
    void shouldRejectNonCashOverpayment() {
        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("ABA_QR")
                                .amount(new BigDecimal("20.00"))
                                .referenceNumber("ABA-REF-002")
                                .confirmed(true)
                                .build()
                ))
                .build();

        assertThrows(BadRequestException.class,
                () -> paymentService.buildTransactions(request, cashier, new BigDecimal("10.00")));
    }

    @Test
    void shouldRejectMixedNonCashOverpaymentWithoutCash() {
        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("ABA_QR")
                                .amount(new BigDecimal("7.00"))
                                .referenceNumber("ABA-REF-003")
                                .confirmed(true)
                                .build(),
                        PaymentRequest.builder()
                                .paymentMethod("CARD")
                                .amount(new BigDecimal("5.00"))
                                .build()
                ))
                .build();

        assertThrows(BadRequestException.class,
                () -> paymentService.buildTransactions(request, cashier, new BigDecimal("10.00")));
    }

    @Test
    void shouldRejectSandboxAbaWhenVerificationNotPaid() {
        when(abaPaymentService.verifyPaymentForCheckout(eq("ABA-SANDBOX-002"), any(BigDecimal.class)))
                .thenThrow(new BadRequestException("ABA payment is not completed yet."));

        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("ABA_QR")
                                .amount(new BigDecimal("10.00"))
                                .externalTransactionId("ABA-SANDBOX-002")
                                .paymentStatus("PENDING")
                                .confirmed(false)
                                .build()
                ))
                .build();

        assertThrows(BadRequestException.class,
                () -> paymentService.buildTransactions(request, cashier, new BigDecimal("10.00")));
    }

    @Test
    void shouldRejectReplayedAbaTransactionAlreadyUsedInActiveSale() {
        when(paymentTransactionRepository.existsByExternalTransactionIdAndSaleStatusNot(
                "ABA-SANDBOX-REPLAY",
                SaleStatus.VOIDED
        )).thenReturn(true);

        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("ABA_QR")
                                .amount(new BigDecimal("10.00"))
                                .externalTransactionId("ABA-SANDBOX-REPLAY")
                                .confirmed(true)
                                .paymentStatus("PAID")
                                .build()
                ))
                .build();

        assertThrows(BadRequestException.class,
                () -> paymentService.buildTransactions(request, cashier, new BigDecimal("10.00")));
    }

    @Test
    void shouldRejectNonPaidNonCashCheckoutLine() {
        CheckoutRequest request = CheckoutRequest.builder()
                .payments(List.of(
                        PaymentRequest.builder()
                                .paymentMethod("CARD")
                                .amount(new BigDecimal("10.00"))
                                .paymentStatus("FAILED")
                                .build()
                ))
                .build();

        assertThrows(BadRequestException.class,
                () -> paymentService.buildTransactions(request, cashier, new BigDecimal("10.00")));
    }
}
