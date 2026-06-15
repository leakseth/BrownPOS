package com.brownpos.backend.service;

import com.brownpos.backend.entity.Refund;
import com.brownpos.backend.entity.Sale;

public interface OrderNumberService {
    void assignSaleOrderNumber(Sale sale);

    void assignRefundNumber(Refund refund);
}
