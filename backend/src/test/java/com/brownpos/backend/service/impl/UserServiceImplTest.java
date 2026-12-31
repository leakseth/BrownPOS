package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.ResetPasswordRequest;
import com.brownpos.backend.dto.SetPinRequest;
import com.brownpos.backend.dto.UpdateUserRequest;
import com.brownpos.backend.dto.UserResponse;
import com.brownpos.backend.entity.Role;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.repository.RoleRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceImplTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private UserServiceImpl userService;

    private Role adminRole;
    private Role cashierRole;
    private User admin;
    private User cashier;

    @BeforeEach
    void setUp() {
        adminRole = Role.builder().id(1L).name(RoleName.ADMIN).build();
        cashierRole = Role.builder().id(2L).name(RoleName.CASHIER).build();
        admin = User.builder().id(1L).name("Admin").email("admin@brownpos.com").role(adminRole).active(true).build();
        cashier = User.builder().id(2L).name("Cashier").email("cashier@brownpos.com").role(cashierRole).active(true).build();
    }

    @Test
    void adminShouldBeAbleToUpdateAnotherUserRoleAndStatus() {
        when(userRepository.findByEmailIgnoreCase("admin@brownpos.com")).thenReturn(Optional.of(admin));
        when(userRepository.findById(2L)).thenReturn(Optional.of(cashier));
        when(roleRepository.findByName(RoleName.ADMIN)).thenReturn(Optional.of(adminRole));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse updated = userService.updateUser(
                2L,
                UpdateUserRequest.builder().name("Lead Cashier").role("ADMIN").active(false).build(),
                "admin@brownpos.com"
        );

        assertEquals("Lead Cashier", updated.getName());
        assertEquals("ADMIN", updated.getRole());
        assertFalse(updated.getActive());
        verify(auditLogService).log(eq(admin), eq("USER_UPDATE"), eq("USER"), eq("2"), any(), any(), any());
    }

    @Test
    void adminShouldNotBeAllowedToDeactivateOwnAccount() {
        when(userRepository.findByEmailIgnoreCase("admin@brownpos.com")).thenReturn(Optional.of(admin));
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        assertThrows(
                BadRequestException.class,
                () -> userService.updateUser(
                        1L,
                        UpdateUserRequest.builder().name("Admin").role("ADMIN").active(false).build(),
                        "admin@brownpos.com"
                )
        );
    }

    @Test
    void adminShouldNotBeAllowedToDemoteOwnRole() {
        when(userRepository.findByEmailIgnoreCase("admin@brownpos.com")).thenReturn(Optional.of(admin));
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        assertThrows(
                BadRequestException.class,
                () -> userService.updateUser(
                        1L,
                        UpdateUserRequest.builder().name("Admin").role("CASHIER").active(true).build(),
                        "admin@brownpos.com"
                )
        );
    }

    @Test
    void adminShouldBeAbleToResetStaffPassword() {
        when(userRepository.findByEmailIgnoreCase("admin@brownpos.com")).thenReturn(Optional.of(admin));
        when(userRepository.findById(2L)).thenReturn(Optional.of(cashier));
        when(passwordEncoder.encode("newSecret123")).thenReturn("$2a$encoded");

        userService.resetPassword(
                2L,
                ResetPasswordRequest.builder().newPassword("newSecret123").build(),
                "admin@brownpos.com"
        );

        assertEquals("$2a$encoded", cashier.getPassword());
        verify(userRepository).save(cashier);
        verify(auditLogService).log(eq(admin), eq("USER_PASSWORD_RESET"), eq("USER"), eq("2"), any(), any(), any());
    }

    @Test
    void shouldAllowSettingManagerPinOnAdminAndRejectOnCashier() {
        when(userRepository.findByEmailIgnoreCase("admin@brownpos.com")).thenReturn(Optional.of(admin));
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));
        when(userRepository.findById(2L)).thenReturn(Optional.of(cashier));
        when(passwordEncoder.encode("4321")).thenReturn("$2a$pinHash");

        userService.setManagerPin(1L, SetPinRequest.builder().pin("4321").build(), "admin@brownpos.com");
        assertEquals("$2a$pinHash", admin.getPinHash());
        verify(auditLogService).log(eq(admin), eq("USER_PIN_UPDATE"), eq("USER"), eq("1"), any(), any(), any());

        assertThrows(
                BadRequestException.class,
                () -> userService.setManagerPin(2L, SetPinRequest.builder().pin("4321").build(), "admin@brownpos.com")
        );
    }
}
