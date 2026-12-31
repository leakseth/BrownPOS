package com.brownpos.backend.service;

import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.dto.ResetPasswordRequest;
import com.brownpos.backend.dto.SetPinRequest;
import com.brownpos.backend.dto.UpdateUserRequest;
import com.brownpos.backend.dto.UserResponse;

public interface UserService {
    PageResponse<UserResponse> getUsers(int page, int size, String keyword, String role, Boolean active);

    UserResponse updateUser(Long id, UpdateUserRequest request, String actorEmail);

    void resetPassword(Long id, ResetPasswordRequest request, String actorEmail);

    void setManagerPin(Long id, SetPinRequest request, String actorEmail);
}
