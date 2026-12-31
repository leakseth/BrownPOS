package com.brownpos.backend.controller;

import com.brownpos.backend.dto.ApiResponse;
import com.brownpos.backend.dto.ModifierGroupRequest;
import com.brownpos.backend.dto.ModifierGroupResponse;
import com.brownpos.backend.service.ModifierGroupService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/modifiers")
@RequiredArgsConstructor
public class ModifierGroupController {

    private final ModifierGroupService modifierGroupService;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<List<ModifierGroupResponse>> getAll(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long categoryId
    ) {
        return ResponseEntity.ok(modifierGroupService.getModifierGroups(status, categoryId));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CASHIER')")
    public ResponseEntity<ModifierGroupResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(modifierGroupService.getModifierGroupById(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ModifierGroupResponse> create(@Valid @RequestBody ModifierGroupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(modifierGroupService.createModifierGroup(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ModifierGroupResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody ModifierGroupRequest request
    ) {
        return ResponseEntity.ok(modifierGroupService.updateModifierGroup(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        modifierGroupService.deleteModifierGroup(id);
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .message("Modifier group deleted successfully.")
                .build());
    }
}
