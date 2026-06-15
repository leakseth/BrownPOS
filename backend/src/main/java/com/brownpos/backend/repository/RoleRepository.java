package com.brownpos.backend.repository;

import com.brownpos.backend.entity.Role;
import com.brownpos.backend.entity.RoleName;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RoleRepository extends JpaRepository<Role, Long> {
    Optional<Role> findByName(RoleName name);
}
