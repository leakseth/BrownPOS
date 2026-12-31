package com.brownpos.backend.repository;

import com.brownpos.backend.entity.HeldOrder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HeldOrderRepository extends JpaRepository<HeldOrder, Long> {
    List<HeldOrder> findAllByOrderByUpdatedAtDesc();
}
