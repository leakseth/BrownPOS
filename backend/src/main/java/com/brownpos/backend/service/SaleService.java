package com.brownpos.backend.service;

import com.brownpos.backend.dto.CheckoutRequest;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.dto.RefundRequest;
import com.brownpos.backend.dto.RefundResponse;
import com.brownpos.backend.dto.SaleResponse;
import com.brownpos.backend.dto.VoidSaleRequest;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;

public interface SaleService {
    SaleResponse checkout(CheckoutRequest request, String cashierEmail);

    PageResponse<SaleResponse> getSales(Pageable pageable,
                                        LocalDateTime from,
                                        LocalDateTime to,
                                        Long cashierId,
                                        String paymentMethod,
                                        String status);

    List<SaleResponse> getAllSales();

    SaleResponse getSaleById(Long saleId);

    SaleResponse voidSale(Long saleId, VoidSaleRequest request, String cashierEmail);

    RefundResponse refundSale(Long saleId, RefundRequest request, String cashierEmail);
}
