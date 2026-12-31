package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.ModifierGroup;
import com.brownpos.backend.entity.ModifierOption;
import com.brownpos.backend.entity.ModifierSelectionType;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.repository.ModifierOptionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class ModifierPricingResolver {

    private final ModifierOptionRepository modifierOptionRepository;

    public ResolvedModifiers resolve(List<Long> rawOptionIds) {
        if (rawOptionIds == null || rawOptionIds.isEmpty()) {
            return ResolvedModifiers.EMPTY;
        }

        LinkedHashSet<Long> uniqueIds = new LinkedHashSet<>();
        for (Long id : rawOptionIds) {
            if (id != null) {
                uniqueIds.add(id);
            }
        }
        if (uniqueIds.isEmpty()) {
            return ResolvedModifiers.EMPTY;
        }

        List<ModifierOption> found = modifierOptionRepository.findAllByIdIn(uniqueIds);
        Map<Long, ModifierOption> byId = found.stream()
                .collect(Collectors.toMap(ModifierOption::getId, Function.identity()));

        if (byId.size() != uniqueIds.size()) {
            throw new BadRequestException("One or more selected modifier options do not exist.");
        }

        Set<Long> singleSelectionGroupsSeen = new HashSet<>();
        List<ModifierOption> ordered = uniqueIds.stream()
                .map(byId::get)
                .sorted(Comparator
                        .comparing((ModifierOption o) -> o.getGroup() != null && o.getGroup().getSortOrder() != null ? o.getGroup().getSortOrder() : 0)
                        .thenComparing(o -> o.getSortOrder() != null ? o.getSortOrder() : 0)
                        .thenComparing(ModifierOption::getId))
                .toList();

        BigDecimal totalDelta = BigDecimal.ZERO;
        StringBuilder summary = new StringBuilder();

        for (ModifierOption option : ordered) {
            ModifierGroup group = option.getGroup();
            if (option.getStatus() != StatusType.ACTIVE || (group != null && group.getStatus() != StatusType.ACTIVE)) {
                throw new BadRequestException("Modifier option is not active: " + option.getName());
            }
            if (group != null && group.getSelectionType() == ModifierSelectionType.SINGLE) {
                if (!singleSelectionGroupsSeen.add(group.getId())) {
                    throw new BadRequestException("Only one option can be selected for modifier group: " + group.getName());
                }
            }

            BigDecimal delta = option.getPriceDelta() == null ? BigDecimal.ZERO : option.getPriceDelta();
            totalDelta = totalDelta.add(delta);

            if (summary.length() > 0) {
                summary.append(", ");
            }
            summary.append(option.getName());
            if (delta.compareTo(BigDecimal.ZERO) > 0) {
                summary.append(" (+$").append(delta.setScale(2, RoundingMode.HALF_UP).toPlainString()).append(")");
            }
        }

        String summaryText = summary.toString();
        if (summaryText.length() > 500) {
            summaryText = summaryText.substring(0, 500);
        }

        return new ResolvedModifiers(
                List.copyOf(uniqueIds),
                summaryText,
                totalDelta.setScale(2, RoundingMode.HALF_UP)
        );
    }

    public record ResolvedModifiers(
            List<Long> optionIds,
            String summary,
            BigDecimal priceDelta
    ) {
        public static final ResolvedModifiers EMPTY = new ResolvedModifiers(List.of(), null, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
    }
}
