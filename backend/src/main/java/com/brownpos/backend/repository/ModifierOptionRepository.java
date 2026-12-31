package com.brownpos.backend.repository;

import com.brownpos.backend.entity.ModifierOption;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ModifierOptionRepository extends JpaRepository<ModifierOption, Long> {
    List<ModifierOption> findAllByIdIn(Collection<Long> ids);
}
