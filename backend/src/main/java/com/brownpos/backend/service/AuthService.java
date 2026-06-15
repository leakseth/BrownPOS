package com.brownpos.backend.service;

import com.brownpos.backend.dto.AuthResponse;
import com.brownpos.backend.dto.LoginRequest;
import com.brownpos.backend.dto.RegisterRequest;
import com.brownpos.backend.dto.UserProfileResponse;

public interface AuthService {
    AuthResponse login(LoginRequest request);

    AuthResponse register(RegisterRequest request);

    UserProfileResponse getCurrentUserProfile(String email);
}
