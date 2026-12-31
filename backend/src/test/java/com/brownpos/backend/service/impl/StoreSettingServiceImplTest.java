package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.StoreSettingRequest;
import com.brownpos.backend.dto.StoreSettingResponse;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.StoreSetting;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.repository.StoreSettingRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StoreSettingServiceImplTest {

    @Mock
    private StoreSettingRepository storeSettingRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private StoreSettingServiceImpl storeSettingService;

    @Captor
    private ArgumentCaptor<StoreSetting> storeSettingCaptor;

    private final Map<String, StoreSetting> inMemorySettings = new HashMap<>();
    private User adminUser;

    @BeforeEach
    void setUp() {
        adminUser = User.builder()
                .id(1L)
                .name("Admin")
                .email("admin@brownpos.com")
                .build();

        lenient().when(userRepository.findByEmailIgnoreCase("admin@brownpos.com"))
                .thenReturn(Optional.of(adminUser));

        lenient().when(storeSettingRepository.findBySettingKey(anyString()))
                .thenAnswer(invocation -> Optional.ofNullable(inMemorySettings.get(invocation.getArgument(0))));

        lenient().when(storeSettingRepository.save(any(StoreSetting.class)))
                .thenAnswer(invocation -> {
                    StoreSetting setting = invocation.getArgument(0);
                    if (setting.getId() == null) {
                        setting.setId((long) (inMemorySettings.size() + 1));
                    }
                    if (setting.getUpdatedAt() == null) {
                        setting.setUpdatedAt(LocalDateTime.now());
                    }
                    inMemorySettings.put(setting.getSettingKey(), setting);
                    return setting;
                });

        lenient().when(storeSettingRepository.findAll())
                .thenAnswer(invocation -> new ArrayList<>(inMemorySettings.values()));
    }

    @Test
    void shouldGetStoreSettings() {
        inMemorySettings.put("STORE_NAME", StoreSetting.builder().settingKey("STORE_NAME").settingValue("BrownPOS").build());
        inMemorySettings.put("CURRENCY_CODE", StoreSetting.builder().settingKey("CURRENCY_CODE").settingValue("USD").build());

        StoreSettingResponse response = storeSettingService.getSettings();

        assertEquals("BrownPOS", response.getShopName());
        assertEquals("USD", response.getCurrency());
    }

    @Test
    void shouldUpdateAllStoreSettings() {
        StoreSettingRequest request = StoreSettingRequest.builder()
                .shopName("BrownPOS Cafe")
                .phone("012345678")
                .taxRate(new BigDecimal("7.00"))
                .currency("USD")
                .build();

        StoreSettingResponse response = storeSettingService.updateSettings(request, "admin@brownpos.com");

        assertEquals("BrownPOS Cafe", response.getShopName());
        assertEquals("012345678", response.getPhone());
        assertEquals(new BigDecimal("7.00"), response.getTaxRate());
        assertEquals("USD", response.getCurrency());
    }

    @Test
    void shouldUpdateOneSettingByKey() {
        StoreSettingResponse response = storeSettingService.updateSettingByKey("store_name", "BrownPOS HQ", "admin@brownpos.com");

        assertEquals("BrownPOS HQ", response.getShopName());
        verify(storeSettingRepository).save(storeSettingCaptor.capture());
        assertEquals("STORE_NAME", storeSettingCaptor.getValue().getSettingKey());
    }

    @Test
    void shouldRejectUnknownSettingKey() {
        assertThrows(BadRequestException.class,
                () -> storeSettingService.updateSettingByKey("UNKNOWN_KEY", "value", "admin@brownpos.com"));
    }

    @Test
    void shouldRejectBlankSettingKey() {
        assertThrows(BadRequestException.class,
                () -> storeSettingService.updateSettingByKey("   ", "value", "admin@brownpos.com"));
    }

    @Test
    void shouldRejectNullSettingValue() {
        assertThrows(BadRequestException.class,
                () -> storeSettingService.updateSettingByKey("STORE_NAME", null, "admin@brownpos.com"));
    }

    @Test
    void shouldRejectEnablingManagerPinWhenNoAdminHasPinSet() {
        when(userRepository.findByRoleNameAndActiveTrueAndPinHashIsNotNull(RoleName.ADMIN))
                .thenReturn(List.of());

        StoreSettingRequest request = StoreSettingRequest.builder()
                .requireManagerPin(true)
                .build();

        assertThrows(BadRequestException.class,
                () -> storeSettingService.updateSettings(request, "admin@brownpos.com"));
    }
}
