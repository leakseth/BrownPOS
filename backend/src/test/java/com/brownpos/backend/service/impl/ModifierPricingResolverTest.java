package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.ModifierGroup;
import com.brownpos.backend.entity.ModifierOption;
import com.brownpos.backend.entity.ModifierSelectionType;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.repository.ModifierOptionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ModifierPricingResolverTest {

    @Mock
    private ModifierOptionRepository modifierOptionRepository;

    private ModifierPricingResolver resolver;

    @BeforeEach
    void setUp() {
        resolver = new ModifierPricingResolver(modifierOptionRepository);
    }

    @Test
    void shouldResolvePriceDeltaAndSummaryForValidSelections() {
        ModifierGroup sizeGroup = ModifierGroup.builder()
                .id(1L).name("Size").selectionType(ModifierSelectionType.SINGLE).sortOrder(1).status(StatusType.ACTIVE).build();
        ModifierGroup addonsGroup = ModifierGroup.builder()
                .id(2L).name("Add-ons").selectionType(ModifierSelectionType.MULTIPLE).sortOrder(2).status(StatusType.ACTIVE).build();

        ModifierOption large = ModifierOption.builder()
                .id(10L).group(sizeGroup).name("Large").priceDelta(new BigDecimal("0.50")).sortOrder(2).status(StatusType.ACTIVE).build();
        ModifierOption extraShot = ModifierOption.builder()
                .id(20L).group(addonsGroup).name("Extra Shot").priceDelta(new BigDecimal("0.75")).sortOrder(1).status(StatusType.ACTIVE).build();
        ModifierOption oatMilk = ModifierOption.builder()
                .id(21L).group(addonsGroup).name("Oat Milk").priceDelta(new BigDecimal("0.60")).sortOrder(2).status(StatusType.ACTIVE).build();

        when(modifierOptionRepository.findAllByIdIn(anyCollection())).thenReturn(List.of(large, extraShot, oatMilk));

        ModifierPricingResolver.ResolvedModifiers resolved = resolver.resolve(List.of(10L, 20L, 21L));

        assertEquals(new BigDecimal("1.85"), resolved.priceDelta());
        assertEquals("Large (+$0.50), Extra Shot (+$0.75), Oat Milk (+$0.60)", resolved.summary());
    }

    @Test
    void shouldRejectMultipleSelectionsInSingleSelectionGroup() {
        ModifierGroup sizeGroup = ModifierGroup.builder()
                .id(1L).name("Size").selectionType(ModifierSelectionType.SINGLE).sortOrder(1).status(StatusType.ACTIVE).build();
        ModifierOption regular = ModifierOption.builder()
                .id(10L).group(sizeGroup).name("Regular").priceDelta(BigDecimal.ZERO).sortOrder(1).status(StatusType.ACTIVE).build();
        ModifierOption large = ModifierOption.builder()
                .id(11L).group(sizeGroup).name("Large").priceDelta(new BigDecimal("0.50")).sortOrder(2).status(StatusType.ACTIVE).build();

        when(modifierOptionRepository.findAllByIdIn(anyCollection())).thenReturn(List.of(regular, large));

        assertThrows(BadRequestException.class, () -> resolver.resolve(List.of(10L, 11L)));
    }
}
