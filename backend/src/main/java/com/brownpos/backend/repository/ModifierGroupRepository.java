package com.brownpos.backend.repository;

import com.brownpos.backend.entity.ModifierGroup;
import com.brownpos.backend.entity.StatusType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ModifierGroupRepository extends JpaRepository<ModifierGroup, Long> {

    List<ModifierGroup> findAllByOrderBySortOrderAscIdAsc();

    List<ModifierGroup> findByStatusOrderBySortOrderAscIdAsc(StatusType status);

    Optional<ModifierGroup> findByNameIgnoreCase(String name);

    @Query("""
            SELECT DISTINCT g FROM ModifierGroup g
            JOIN g.categories c
            WHERE c.id = :categoryId
              AND g.status = com.brownpos.backend.entity.StatusType.ACTIVE
            ORDER BY g.sortOrder ASC, g.id ASC
            """)
    List<ModifierGroup> findActiveByCategoryId(@Param("categoryId") Long categoryId);
}
