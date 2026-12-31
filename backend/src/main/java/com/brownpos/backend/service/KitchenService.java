package com.brownpos.backend.service;

import com.brownpos.backend.dto.SaleResponse;

import java.util.List;

public interface KitchenService {
    List<SaleResponse> getKitchenOrders(boolean includeCompleted);

    SaleResponse updateFulfillmentStatus(Long saleId, String statusValue, String actorEmail);
}
