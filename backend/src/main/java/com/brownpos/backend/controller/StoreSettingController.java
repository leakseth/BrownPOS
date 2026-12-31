package com.brownpos.backend.controller;

import com.brownpos.backend.dto.StoreSettingRequest;
import com.brownpos.backend.dto.StoreSettingResponse;
import com.brownpos.backend.dto.StoreSettingValueRequest;
import jakarta.validation.constraints.NotBlank;
import com.brownpos.backend.service.StoreSettingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.validation.annotation.Validated;

@RestController
@RequestMapping("/api/store-settings")
@RequiredArgsConstructor
@Validated
public class StoreSettingController {

    private final StoreSettingService storeSettingService;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<StoreSettingResponse> getSettings() {
        return ResponseEntity.ok(storeSettingService.getSettings());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<StoreSettingResponse> updateSettings(
            @Valid @RequestBody StoreSettingRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(storeSettingService.updateSettings(request, authentication.getName()));
    }

    @PutMapping("/{key}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<StoreSettingResponse> updateSettingByKey(
            @PathVariable @NotBlank(message = "Setting key must not be blank.") String key,
            @Valid @RequestBody StoreSettingValueRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(storeSettingService.updateSettingByKey(
                key,
                request.getSettingValue(),
                authentication.getName()
        ));
    }
}
