package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.ModifierGroupRequest;
import com.brownpos.backend.dto.ModifierGroupResponse;
import com.brownpos.backend.dto.ModifierOptionRequest;
import com.brownpos.backend.dto.ModifierOptionResponse;
import com.brownpos.backend.entity.Category;
import com.brownpos.backend.entity.ModifierGroup;
import com.brownpos.backend.entity.ModifierOption;
import com.brownpos.backend.entity.ModifierSelectionType;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.CategoryRepository;
import com.brownpos.backend.repository.ModifierGroupRepository;
import com.brownpos.backend.service.ModifierGroupService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ModifierGroupServiceImpl implements ModifierGroupService {

    private final ModifierGroupRepository modifierGroupRepository;
    private final CategoryRepository categoryRepository;

    @Override
    @Transactional(readOnly = true)
    public List<ModifierGroupResponse> getModifierGroups(String status, Long categoryId) {
        List<ModifierGroup> groups;
        if (categoryId != null) {
            groups = modifierGroupRepository.findActiveByCategoryId(categoryId);
        } else if (StringUtils.hasText(status)) {
            groups = modifierGroupRepository.findByStatusOrderBySortOrderAscIdAsc(parseStatus(status));
        } else {
            groups = modifierGroupRepository.findAllByOrderBySortOrderAscIdAsc();
        }
        return groups.stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ModifierGroupResponse getModifierGroupById(Long id) {
        return toResponse(findGroup(id));
    }

    @Override
    @Transactional
    public ModifierGroupResponse createModifierGroup(ModifierGroupRequest request) {
        String normalizedName = request.getName().trim();
        modifierGroupRepository.findByNameIgnoreCase(normalizedName)
                .ifPresent(existing -> {
                    throw new BadRequestException("Modifier group with this name already exists.");
                });

        ModifierGroup group = new ModifierGroup();
        applyRequest(group, request, normalizedName);
        ModifierGroup saved = modifierGroupRepository.save(group);
        return toResponse(saved);
    }

    @Override
    @Transactional
    public ModifierGroupResponse updateModifierGroup(Long id, ModifierGroupRequest request) {
        ModifierGroup group = findGroup(id);
        String normalizedName = request.getName().trim();

        modifierGroupRepository.findByNameIgnoreCase(normalizedName)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new BadRequestException("Modifier group with this name already exists.");
                });

        applyRequest(group, request, normalizedName);
        ModifierGroup saved = modifierGroupRepository.save(group);
        return toResponse(saved);
    }

    @Override
    @Transactional
    public void deleteModifierGroup(Long id) {
        ModifierGroup group = findGroup(id);
        modifierGroupRepository.delete(group);
    }

    private void applyRequest(ModifierGroup group, ModifierGroupRequest request, String normalizedName) {
        group.setName(normalizedName);
        ModifierSelectionType selectionType = parseSelectionType(request.getSelectionType());
        group.setSelectionType(selectionType);
        group.setRequired(Boolean.TRUE.equals(request.getRequired()));
        group.setSortOrder(request.getSortOrder() == null ? 0 : request.getSortOrder());
        group.setStatus(parseStatusOrDefault(request.getStatus()));

        Set<Category> assignedCategories = new LinkedHashSet<>();
        if (request.getCategoryIds() != null && !request.getCategoryIds().isEmpty()) {
            List<Category> found = categoryRepository.findAllById(request.getCategoryIds());
            if (found.size() != new HashSet<>(request.getCategoryIds()).size()) {
                throw new BadRequestException("One or more selected categories do not exist.");
            }
            assignedCategories.addAll(found);
        }
        group.getCategories().clear();
        group.getCategories().addAll(assignedCategories);

        syncOptions(group, request.getOptions(), selectionType);
    }

    private void syncOptions(ModifierGroup group, List<ModifierOptionRequest> optionRequests, ModifierSelectionType selectionType) {
        Set<String> seenNames = new HashSet<>();
        Map<Long, ModifierOption> existingById = group.getOptions().stream()
                .filter(opt -> opt.getId() != null)
                .collect(Collectors.toMap(ModifierOption::getId, Function.identity()));

        List<ModifierOption> nextOptions = new ArrayList<>();
        boolean defaultAssigned = false;

        for (int idx = 0; idx < optionRequests.size(); idx++) {
            ModifierOptionRequest req = optionRequests.get(idx);
            String optName = req.getName().trim();
            if (!seenNames.add(optName.toLowerCase(Locale.ROOT))) {
                throw new BadRequestException("Duplicate option name in group: " + optName);
            }

            BigDecimal delta = req.getPriceDelta() == null
                    ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                    : req.getPriceDelta().setScale(2, RoundingMode.HALF_UP);
            if (delta.compareTo(BigDecimal.ZERO) < 0) {
                throw new BadRequestException("Option price delta cannot be negative: " + optName);
            }

            boolean isDefault = Boolean.TRUE.equals(req.getIsDefault());
            if (selectionType == ModifierSelectionType.SINGLE && isDefault) {
                if (defaultAssigned) {
                    isDefault = false;
                } else {
                    defaultAssigned = true;
                }
            }

            ModifierOption option = (req.getId() != null && existingById.containsKey(req.getId()))
                    ? existingById.get(req.getId())
                    : new ModifierOption();
            option.setGroup(group);
            option.setName(optName);
            option.setPriceDelta(delta);
            option.setIsDefault(isDefault);
            option.setSortOrder(req.getSortOrder() == null ? idx + 1 : req.getSortOrder());
            option.setStatus(parseStatusOrDefault(req.getStatus()));
            nextOptions.add(option);
        }

        group.getOptions().clear();
        group.getOptions().addAll(nextOptions);
    }

    private ModifierGroup findGroup(Long id) {
        return modifierGroupRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Modifier group not found with ID: " + id));
    }

    private ModifierSelectionType parseSelectionType(String value) {
        if (!StringUtils.hasText(value)) {
            return ModifierSelectionType.SINGLE;
        }
        try {
            return ModifierSelectionType.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Selection type must be SINGLE or MULTIPLE.");
        }
    }

    private StatusType parseStatusOrDefault(String value) {
        if (!StringUtils.hasText(value)) {
            return StatusType.ACTIVE;
        }
        return parseStatus(value);
    }

    private StatusType parseStatus(String value) {
        try {
            return StatusType.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Status must be ACTIVE or INACTIVE.");
        }
    }

    private ModifierGroupResponse toResponse(ModifierGroup group) {
        List<Category> sortedCategories = group.getCategories().stream()
                .sorted(Comparator.comparing(Category::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();

        List<ModifierOptionResponse> optionResponses = group.getOptions().stream()
                .sorted(Comparator.comparing(ModifierOption::getSortOrder, Comparator.nullsLast(Integer::compareTo))
                        .thenComparing(ModifierOption::getId, Comparator.nullsLast(Long::compareTo)))
                .map(option -> ModifierOptionResponse.builder()
                        .id(option.getId())
                        .name(option.getName())
                        .priceDelta(option.getPriceDelta())
                        .isDefault(option.getIsDefault())
                        .sortOrder(option.getSortOrder())
                        .status(option.getStatus().name())
                        .build())
                .toList();

        return ModifierGroupResponse.builder()
                .id(group.getId())
                .name(group.getName())
                .selectionType(group.getSelectionType().name())
                .required(group.getRequired())
                .sortOrder(group.getSortOrder())
                .status(group.getStatus().name())
                .categoryIds(sortedCategories.stream().map(Category::getId).toList())
                .categoryNames(sortedCategories.stream().map(Category::getName).toList())
                .options(optionResponses)
                .build();
    }
}
