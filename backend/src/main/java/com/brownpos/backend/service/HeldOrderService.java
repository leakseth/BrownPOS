package com.brownpos.backend.service;

import com.brownpos.backend.dto.HeldOrderRequest;
import com.brownpos.backend.dto.HeldOrderResponse;

import java.util.List;

public interface HeldOrderService {
    List<HeldOrderResponse> getAllHeldOrders();

    HeldOrderResponse createHeldOrder(HeldOrderRequest request, String actorEmail);

    void deleteHeldOrder(Long id, String actorEmail);
}
