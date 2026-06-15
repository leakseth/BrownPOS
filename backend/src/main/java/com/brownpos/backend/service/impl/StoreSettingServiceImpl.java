package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.StoreSettingRequest;
import com.brownpos.backend.dto.StoreSettingResponse;
import com.brownpos.backend.entity.StoreSetting;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.StoreSettingRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.StoreSettingService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.LinkedHashMap;

@Service
@RequiredArgsConstructor
public class StoreSettingServiceImpl implements StoreSettingService {

    private static final String KEY_STORE_NAME = "STORE_NAME";
    private static final String KEY_STORE_PHONE = "STORE_PHONE";
    private static final String KEY_STORE_ADDRESS = "STORE_ADDRESS";
    private static final String KEY_DEFAULT_TAX_RATE = "DEFAULT_TAX_RATE";
    private static final String KEY_RECEIPT_FOOTER_MESSAGE = "RECEIPT_FOOTER_MESSAGE";
    private static final String KEY_CURRENCY = "CURRENCY_CODE";
    private static final String KEY_LOGO_URL = "LOGO_URL";

    private static final Map<String, SettingDefinition> SUPPORTED_SETTINGS;

    static {
        Map<String, SettingDefinition> definitions = new LinkedHashMap<>();
        definitions.put(KEY_STORE_NAME, new SettingDefinition("STRING", "Store display name"));
        definitions.put(KEY_STORE_PHONE, new SettingDefinition("STRING", "Store phone number"));
        definitions.put(KEY_STORE_ADDRESS, new SettingDefinition("STRING", "Store address"));
        definitions.put(KEY_DEFAULT_TAX_RATE, new SettingDefinition("DECIMAL", "Default tax rate"));
        definitions.put(KEY_RECEIPT_FOOTER_MESSAGE, new SettingDefinition("STRING", "Receipt footer text"));
        definitions.put(KEY_CURRENCY, new SettingDefinition("STRING", "Currency code"));
        definitions.put(KEY_LOGO_URL, new SettingDefinition("STRING", "Receipt/logo URL"));
        SUPPORTED_SETTINGS = Collections.unmodifiableMap(definitions);
    }

    private final StoreSettingRepository storeSettingRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    @Override
    @Transactional(readOnly = true)
    public StoreSettingResponse getSettings() {
        return toResponse(storeSettingRepository.findAll());
    }

    @Override
    @Transactional
    public StoreSettingResponse updateSettings(StoreSettingRequest request, String actorEmail) {
        User actor = findActor(actorEmail);

        upsertIfPresent(KEY_STORE_NAME, request.getShopName(), actor);
        upsertIfPresent(KEY_STORE_PHONE, request.getPhone(), actor);
        upsertIfPresent(KEY_STORE_ADDRESS, request.getAddress(), actor);
        upsertIfPresent(KEY_DEFAULT_TAX_RATE, request.getTaxRate() == null ? null : request.getTaxRate().toPlainString(), actor);
        upsertIfPresent(KEY_RECEIPT_FOOTER_MESSAGE, request.getReceiptFooterMessage(), actor);
        upsertIfPresent(KEY_CURRENCY, request.getCurrency(), actor);
        upsertIfPresent(KEY_LOGO_URL, request.getLogoUrl(), actor);

        auditLogService.log(
                actor,
                "STORE_SETTINGS_UPDATE",
                "STORE_SETTING",
                "GLOBAL",
                "Updated store settings",
                null,
                null
        );

        return toResponse(storeSettingRepository.findAll());
    }

    @Override
    @Transactional
    public StoreSettingResponse updateSettingByKey(String key, String value, String actorEmail) {
        User actor = findActor(actorEmail);
        String normalizedKey = normalizeAndValidateKey(key);
        if (value == null) {
            throw new BadRequestException("Setting value must not be null.");
        }

        upsert(normalizedKey, value, actor);

        auditLogService.log(
                actor,
                "STORE_SETTING_UPDATE",
                "STORE_SETTING",
                normalizedKey,
                "Updated store setting key: " + normalizedKey,
                null,
                null
        );

        return toResponse(storeSettingRepository.findAll());
    }

    private User findActor(String actorEmail) {
        return userRepository.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + actorEmail));
    }

    private void upsertIfPresent(String key, String value, User actor) {
        if (value != null) {
            upsert(key, value, actor);
        }
    }

    private void upsert(String key, String value, User actor) {
        SettingDefinition definition = SUPPORTED_SETTINGS.get(key);
        if (definition == null) {
            throw new BadRequestException("Unknown store setting key: " + key);
        }

        StoreSetting setting = storeSettingRepository.findBySettingKey(key)
                .orElseGet(() -> StoreSetting.builder().settingKey(key).build());

        setting.setSettingValue(value);
        setting.setValueType(definition.valueType());
        setting.setDescription(definition.description());
        setting.setUpdatedBy(actor);
        storeSettingRepository.save(setting);
    }

    private String normalizeAndValidateKey(String key) {
        if (key == null || key.isBlank()) {
            throw new BadRequestException("Setting key must not be blank.");
        }
        String normalized = key.trim().toUpperCase();
        if (!SUPPORTED_SETTINGS.containsKey(normalized)) {
            throw new BadRequestException("Unknown store setting key: " + key);
        }
        return normalized;
    }

    private StoreSettingResponse toResponse(List<StoreSetting> settings) {
        Map<String, StoreSetting> map = new HashMap<>();
        LocalDateTime latest = null;
        for (StoreSetting setting : settings) {
            map.put(setting.getSettingKey(), setting);
            if (latest == null || (setting.getUpdatedAt() != null && setting.getUpdatedAt().isAfter(latest))) {
                latest = setting.getUpdatedAt();
            }
        }

        return StoreSettingResponse.builder()
                .shopName(getValue(map, KEY_STORE_NAME))
                .phone(getValue(map, KEY_STORE_PHONE))
                .address(getValue(map, KEY_STORE_ADDRESS))
                .taxRate(parseBigDecimal(getValue(map, KEY_DEFAULT_TAX_RATE)))
                .receiptFooterMessage(getValue(map, KEY_RECEIPT_FOOTER_MESSAGE))
                .currency(getValue(map, KEY_CURRENCY))
                .logoUrl(getValue(map, KEY_LOGO_URL))
                .updatedAt(latest)
                .build();
    }

    private String getValue(Map<String, StoreSetting> map, String key) {
        StoreSetting setting = map.get(key);
        return setting == null ? null : setting.getSettingValue();
    }

    private BigDecimal parseBigDecimal(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return new BigDecimal(value);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    public static Set<String> supportedKeys() {
        return SUPPORTED_SETTINGS.keySet();
    }

    private record SettingDefinition(String valueType, String description) {
    }
}
