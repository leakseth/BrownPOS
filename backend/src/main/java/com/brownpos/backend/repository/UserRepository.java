package com.brownpos.backend.repository;

import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<User> findByRoleNameAndActiveTrueAndPinHashIsNotNull(RoleName roleName);

    @Query("""
            SELECT u FROM User u
            WHERE (:keyword IS NULL OR LOWER(u.name) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :keyword, '%')))
              AND (:roleName IS NULL OR u.role.name = :roleName)
              AND (:active IS NULL OR u.active = :active)
            """)
    Page<User> findUsers(
            @Param("keyword") String keyword,
            @Param("roleName") RoleName roleName,
            @Param("active") Boolean active,
            Pageable pageable
    );
}
