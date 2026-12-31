package com.brownpos.backend.service;

import com.brownpos.backend.dto.StoreSettingRequest;
import com.brownpos.backend.dto.StoreSettingResponse;

public interface StoreSettingService {
    StoreSettingResponse getSettings();

    StoreSettingResponse updateSettings(StoreSettingRequest request, String actorEmail);

    StoreSettingResponse updateSettingByKey(String key, String value, String actorEmail);

    boolean isManagerPinRequired();

    boolean isBlindCashCloseEnabled();
}
