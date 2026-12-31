package com.brownpos.backend.controller;

import com.brownpos.backend.dto.ApiResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.dto.ResetPasswordRequest;
import com.brownpos.backend.dto.SetPinRequest;
import com.brownpos.backend.dto.UpdateUserRequest;
import com.brownpos.backend.dto.UserResponse;
import com.brownpos.backend.service.UserService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PageResponse<UserResponse>> getUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) Boolean active
    ) {
        return ResponseEntity.ok(userService.getUsers(page, size, keyword, role, active));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserResponse> updateUser(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(userService.updateUser(id, request, authentication.getName()));
    }

    @PutMapping("/{id}/password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
            @PathVariable Long id,
            @Valid @RequestBody ResetPasswordRequest request,
            Authentication authentication
    ) {
        userService.resetPassword(id, request, authentication.getName());
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .message("User password reset successfully.")
                .build());
    }

    @PutMapping("/{id}/pin")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> setManagerPin(
            @PathVariable Long id,
            @Valid @RequestBody SetPinRequest request,
            Authentication authentication
    ) {
        userService.setManagerPin(id, request, authentication.getName());
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .message("Manager PIN updated successfully.")
                .build());
    }
}
