package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.Refund;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.service.OrderNumberService;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

@Service
public class OrderNumberServiceImpl implements OrderNumberService {

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyyMMdd");

    @Override
    public void assignSaleOrderNumber(Sale sale) {
        if (sale.getId() == null) {
            throw new BadRequestException("Sale must be saved before assigning order number.");
        }
        LocalDateTime sourceDate = sale.getSaleDate() == null ? LocalDateTime.now() : sale.getSaleDate();
        String orderNumber = "SALE-" + sourceDate.format(DATE_FORMATTER) + "-" + String.format("%06d", sale.getId());
        sale.setOrderNumber(orderNumber);
    }

    @Override
    public void assignRefundNumber(Refund refund) {
        if (refund.getId() == null) {
            throw new BadRequestException("Refund must be saved before assigning refund number.");
        }
        LocalDateTime sourceDate = refund.getRefundDate() == null ? LocalDateTime.now() : refund.getRefundDate();
        String refundNumber = "REF-" + sourceDate.format(DATE_FORMATTER) + "-" + String.format("%06d", refund.getId());
        refund.setRefundNumber(refundNumber);
    }
}
