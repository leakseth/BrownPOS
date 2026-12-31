package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.StoreSettingRequest;
import com.brownpos.backend.dto.StoreSettingResponse;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.StoreSetting;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.StoreSettingRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.StoreSettingService;
import com.brownpos.backend.util.KhqrPayloadGenerator;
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
    private static final String KEY_EXCHANGE_RATE_KHR = "EXCHANGE_RATE_KHR";
    private static final String KEY_REQUIRE_MANAGER_PIN = "REQUIRE_MANAGER_PIN";
    private static final String KEY_BLIND_CASH_CLOSE = "BLIND_CASH_CLOSE";
    private static final String KEY_KHQR_ACCOUNT_ID = "KHQR_ACCOUNT_ID";
    private static final String KEY_KHQR_MERCHANT_NAME = "KHQR_MERCHANT_NAME";
    private static final String KEY_KHQR_MERCHANT_CITY = "KHQR_MERCHANT_CITY";
    private static final String KEY_KHQR_STATIC_PAYLOAD = "KHQR_STATIC_PAYLOAD";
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
        definitions.put(KEY_EXCHANGE_RATE_KHR, new SettingDefinition("DECIMAL", "USD to KHR exchange rate"));
        definitions.put(KEY_REQUIRE_MANAGER_PIN, new SettingDefinition("BOOLEAN", "Require manager PIN for cashier voids and refunds"));
        definitions.put(KEY_BLIND_CASH_CLOSE, new SettingDefinition("BOOLEAN", "Hide expected cash drawer amount from cashiers until shift is closed"));
        definitions.put(KEY_KHQR_ACCOUNT_ID, new SettingDefinition("STRING", "Bakong / ABA KHQR account ID (e.g. shop@abaa)"));
        definitions.put(KEY_KHQR_MERCHANT_NAME, new SettingDefinition("STRING", "KHQR merchant display name (ASCII, max 25 chars)"));
        definitions.put(KEY_KHQR_MERCHANT_CITY, new SettingDefinition("STRING", "KHQR merchant city (default Phnom Penh)"));
        definitions.put(KEY_KHQR_STATIC_PAYLOAD, new SettingDefinition("STRING", "Existing static ABA/Bakong KHQR payload to inject dynamic amounts"));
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
        upsertIfPresent(KEY_EXCHANGE_RATE_KHR, request.getExchangeRateKhr() == null ? null : request.getExchangeRateKhr().toPlainString(), actor);
        if (request.getRequireManagerPin() != null) {
            if (Boolean.TRUE.equals(request.getRequireManagerPin())) {
                ensureActiveAdminPinExists();
            }
            upsert(KEY_REQUIRE_MANAGER_PIN, String.valueOf(request.getRequireManagerPin()), actor);
        }
        if (request.getBlindCashClose() != null) {
            upsert(KEY_BLIND_CASH_CLOSE, String.valueOf(request.getBlindCashClose()), actor);
        }
        upsertIfPresent(KEY_KHQR_ACCOUNT_ID, request.getKhqrAccountId(), actor);
        upsertIfPresent(KEY_KHQR_MERCHANT_NAME, request.getKhqrMerchantName(), actor);
        upsertIfPresent(KEY_KHQR_MERCHANT_CITY, request.getKhqrMerchantCity(), actor);
        upsertIfPresent(KEY_KHQR_STATIC_PAYLOAD, request.getKhqrStaticPayload(), actor);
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

    @Override
    @Transactional(readOnly = true)
    public boolean isManagerPinRequired() {
        return storeSettingRepository.findBySettingKey(KEY_REQUIRE_MANAGER_PIN)
                .map(setting -> Boolean.parseBoolean(setting.getSettingValue()))
                .orElse(false);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isBlindCashCloseEnabled() {
        return storeSettingRepository.findBySettingKey(KEY_BLIND_CASH_CLOSE)
                .map(setting -> Boolean.parseBoolean(setting.getSettingValue()))
                .orElse(false);
    }

    private void ensureActiveAdminPinExists() {
        if (userRepository.findByRoleNameAndActiveTrueAndPinHashIsNotNull(RoleName.ADMIN).isEmpty()) {
            throw new BadRequestException("Set a Manager PIN for at least one ADMIN user under Staff & Users before enabling Manager PIN enforcement.");
        }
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

        String normalizedValue = value.trim();
        if ("DECIMAL".equals(definition.valueType())) {
            BigDecimal parsed;
            try {
                parsed = new BigDecimal(normalizedValue);
            } catch (NumberFormatException ex) {
                throw new BadRequestException(key + " must be a valid number.");
            }
            if (KEY_DEFAULT_TAX_RATE.equals(key) && parsed.compareTo(BigDecimal.ZERO) < 0) {
                throw new BadRequestException("Default tax rate cannot be negative.");
            }
            if (KEY_EXCHANGE_RATE_KHR.equals(key) && parsed.compareTo(BigDecimal.ZERO) <= 0) {
                throw new BadRequestException("KHR exchange rate must be greater than zero.");
            }
            normalizedValue = parsed.toPlainString();
        } else if ("BOOLEAN".equals(definition.valueType())) {
            if (!"true".equalsIgnoreCase(normalizedValue) && !"false".equalsIgnoreCase(normalizedValue)) {
                throw new BadRequestException(key + " must be true or false.");
            }
            normalizedValue = normalizedValue.toLowerCase();
            if (KEY_REQUIRE_MANAGER_PIN.equals(key) && "true".equals(normalizedValue)) {
                ensureActiveAdminPinExists();
            }
        } else if (KEY_KHQR_ACCOUNT_ID.equals(key)) {
            KhqrPayloadGenerator.validateBakongAccountId(normalizedValue);
        } else if (KEY_KHQR_STATIC_PAYLOAD.equals(key)) {
            KhqrPayloadGenerator.validateStaticPayload(normalizedValue);
        }

        StoreSetting setting = storeSettingRepository.findBySettingKey(key)
                .orElseGet(() -> StoreSetting.builder().settingKey(key).build());

        setting.setSettingValue(normalizedValue);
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
                .exchangeRateKhr(parseBigDecimal(getValue(map, KEY_EXCHANGE_RATE_KHR)))
                .requireManagerPin(parseBoolean(getValue(map, KEY_REQUIRE_MANAGER_PIN)))
                .blindCashClose(parseBoolean(getValue(map, KEY_BLIND_CASH_CLOSE)))
                .khqrAccountId(getValue(map, KEY_KHQR_ACCOUNT_ID))
                .khqrMerchantName(getValue(map, KEY_KHQR_MERCHANT_NAME))
                .khqrMerchantCity(getValue(map, KEY_KHQR_MERCHANT_CITY))
                .khqrStaticPayload(getValue(map, KEY_KHQR_STATIC_PAYLOAD))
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

    private Boolean parseBoolean(String value) {
        if (value == null || value.isBlank()) {
            return Boolean.FALSE;
        }
        return Boolean.parseBoolean(value.trim());
    }

    public static Set<String> supportedKeys() {
        return SUPPORTED_SETTINGS.keySet();
    }

    private record SettingDefinition(String valueType, String description) {
    }
}
