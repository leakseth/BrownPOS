package com.brownpos.backend.service;

import com.brownpos.backend.dto.ModifierGroupRequest;
import com.brownpos.backend.dto.ModifierGroupResponse;

import java.util.List;

public interface ModifierGroupService {
    List<ModifierGroupResponse> getModifierGroups(String status, Long categoryId);

    ModifierGroupResponse getModifierGroupById(Long id);

    ModifierGroupResponse createModifierGroup(ModifierGroupRequest request);

    ModifierGroupResponse updateModifierGroup(Long id, ModifierGroupRequest request);

    void deleteModifierGroup(Long id);
}
