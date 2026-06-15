package com.brownpos.backend.service;

import com.brownpos.backend.dto.CheckoutRequest;
import com.brownpos.backend.entity.Payment;
import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.User;

import java.math.BigDecimal;
import java.util.List;

public interface PaymentService {
    PaymentMethod resolvePaymentMethod(String value);

    List<PaymentTransaction> buildTransactions(CheckoutRequest request, User cashier, BigDecimal totalAmount);

    Payment buildPayment(Sale sale, List<PaymentTransaction> transactions, BigDecimal totalAmount);
}
