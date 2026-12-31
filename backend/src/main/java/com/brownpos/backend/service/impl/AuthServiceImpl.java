package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.AuthResponse;
import com.brownpos.backend.dto.LoginRequest;
import com.brownpos.backend.dto.RegisterRequest;
import com.brownpos.backend.dto.UserProfileResponse;
import com.brownpos.backend.entity.Role;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.mapper.UserMapper;
import com.brownpos.backend.repository.RoleRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.security.CustomUserDetails;
import com.brownpos.backend.security.JwtService;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final AuthenticationManager authenticationManager;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserMapper userMapper;
    private final AuditLogService auditLogService;

    @Override
    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, request.getPassword())
        );
        CustomUserDetails userDetails = (CustomUserDetails) authentication.getPrincipal();
        User user = userDetails.getUser();
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);

        String role = user.getRole().getName().name();
        String token = jwtService.generateToken(userDetails, role);

        auditLogService.log(
                user,
                "LOGIN_SUCCESS",
                "USER",
                String.valueOf(user.getId()),
                "User logged in successfully",
                null,
                null
        );

        return AuthResponse.builder()
                .token(token)
                .user(userMapper.toProfileResponse(user))
                .build();
    }

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        return register(request, null);
    }

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request, String actorEmail) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new BadRequestException("Email is already registered.");
        }

        RoleName roleName = resolveRoleName(request.getRole());
        Role role = roleRepository.findByName(roleName)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + roleName));

        User user = new User();
        user.setName(request.getName());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(role);
        user.setActive(true);

        User savedUser = userRepository.save(user);
        CustomUserDetails userDetails = new CustomUserDetails(savedUser);
        String token = jwtService.generateToken(userDetails, savedUser.getRole().getName().name());

        User actor = StringUtils.hasText(actorEmail)
                ? userRepository.findByEmailIgnoreCase(actorEmail.trim()).orElse(savedUser)
                : savedUser;

        auditLogService.log(
                actor,
                "USER_REGISTER",
                "USER",
                String.valueOf(savedUser.getId()),
                "Created user account " + savedUser.getEmail(),
                null,
                null
        );

        return AuthResponse.builder()
                .token(token)
                .user(userMapper.toProfileResponse(savedUser))
                .build();
    }

    @Override
    public UserProfileResponse getCurrentUserProfile(String email) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
        return userMapper.toProfileResponse(user);
    }

    private RoleName resolveRoleName(String roleValue) {
        if (!StringUtils.hasText(roleValue)) {
            return RoleName.CASHIER;
        }
        try {
            return RoleName.valueOf(roleValue.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Role must be ADMIN or CASHIER.");
        }
    }
}
