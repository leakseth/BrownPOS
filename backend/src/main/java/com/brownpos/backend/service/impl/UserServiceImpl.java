package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.dto.ResetPasswordRequest;
import com.brownpos.backend.dto.SetPinRequest;
import com.brownpos.backend.dto.UpdateUserRequest;
import com.brownpos.backend.dto.UserResponse;
import com.brownpos.backend.entity.Role;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.RoleRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<UserResponse> getUsers(int page, int size, String keyword, String role, Boolean active) {
        String normalizedKeyword = StringUtils.hasText(keyword) ? keyword.trim() : null;
        RoleName roleName = parseRoleNullable(role);

        Page<User> users = userRepository.findUsers(
                normalizedKeyword,
                roleName,
                active,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdDate"))
        );

        return PageResponse.from(users.map(this::toResponse));
    }

    @Override
    @Transactional
    public UserResponse updateUser(Long id, UpdateUserRequest request, String actorEmail) {
        User actor = findUserByEmail(actorEmail);
        User target = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + id));

        RoleName nextRoleName = parseRoleRequired(request.getRole());
        boolean isSelf = actor.getId().equals(target.getId());
        if (isSelf && Boolean.FALSE.equals(request.getActive())) {
            throw new BadRequestException("You cannot deactivate your own account.");
        }
        if (isSelf && nextRoleName != RoleName.ADMIN) {
            throw new BadRequestException("You cannot remove your own ADMIN role.");
        }

        Role role = roleRepository.findByName(nextRoleName)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + nextRoleName));

        target.setName(request.getName().trim());
        target.setRole(role);
        target.setActive(request.getActive());

        User saved = userRepository.save(target);

        auditLogService.log(
                actor,
                "USER_UPDATE",
                "USER",
                String.valueOf(saved.getId()),
                "Updated user " + saved.getEmail() + " (role=" + nextRoleName + ", active=" + saved.getActive() + ")",
                null,
                null
        );

        return toResponse(saved);
    }

    @Override
    @Transactional
    public void resetPassword(Long id, ResetPasswordRequest request, String actorEmail) {
        User actor = findUserByEmail(actorEmail);
        User target = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + id));

        target.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(target);

        auditLogService.log(
                actor,
                "USER_PASSWORD_RESET",
                "USER",
                String.valueOf(target.getId()),
                "Reset password for user " + target.getEmail(),
                null,
                null
        );
    }

    @Override
    @Transactional
    public void setManagerPin(Long id, SetPinRequest request, String actorEmail) {
        User actor = findUserByEmail(actorEmail);
        User target = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + id));

        if (target.getRole() == null || target.getRole().getName() != RoleName.ADMIN) {
            throw new BadRequestException("Manager PIN can only be assigned to ADMIN accounts.");
        }

        target.setPinHash(passwordEncoder.encode(request.getPin().trim()));
        userRepository.save(target);

        auditLogService.log(
                actor,
                "USER_PIN_UPDATE",
                "USER",
                String.valueOf(target.getId()),
                "Updated Manager PIN for " + target.getEmail(),
                null,
                null
        );
    }

    private User findUserByEmail(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }

    private RoleName parseRoleNullable(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return parseRoleRequired(value);
    }

    private RoleName parseRoleRequired(String value) {
        try {
            return RoleName.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Role must be ADMIN or CASHIER.");
        }
    }

    private UserResponse toResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole().getName().name())
                .active(user.getActive())
                .hasPin(StringUtils.hasText(user.getPinHash()))
                .createdDate(user.getCreatedDate())
                .updatedDate(user.getUpdatedDate())
                .lastLoginAt(user.getLastLoginAt())
                .build();
    }
}
