package com.brownpos.backend.service;

import com.brownpos.backend.dto.CashSessionResponse;
import com.brownpos.backend.dto.CloseCashSessionRequest;
import com.brownpos.backend.dto.OpenCashSessionRequest;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.CashSession;
import com.brownpos.backend.entity.User;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public interface CashSessionService {
    CashSessionResponse openSession(OpenCashSessionRequest request, String cashierEmail);

    CashSessionResponse closeSession(Long cashSessionId, CloseCashSessionRequest request, String cashierEmail);

    CashSessionResponse getCurrentSession(String cashierEmail);

    PageResponse<CashSessionResponse> getSessions(Pageable pageable,
                                                  Long cashierId,
                                                  String status,
                                                  LocalDateTime from,
                                                  LocalDateTime to);

    PageResponse<CashSessionResponse> getSessions(Pageable pageable,
                                                  Long cashierId,
                                                  String status,
                                                  LocalDateTime from,
                                                  LocalDateTime to,
                                                  boolean hideOpenExpected);

    CashSession findOpenSessionByCashier(User cashier);

    void recordCashSaleIfApplicable(CashSession cashSession, BigDecimal cashAmount, User actor, Long saleId);

    void recordCashRefundIfApplicable(CashSession cashSession, BigDecimal cashAmount, User actor, Long saleId, String description);
}
