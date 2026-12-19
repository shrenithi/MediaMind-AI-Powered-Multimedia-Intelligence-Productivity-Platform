package com.mediamind.repository;

import com.mediamind.entity.ActionItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ActionItemRepository extends JpaRepository<ActionItem, Long> {
    List<ActionItem> findByContentIdAndUserIdOrderByCreatedAtAsc(Long contentId, Long userId);
    List<ActionItem> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<ActionItem> findByIdAndUserId(Long id, Long userId);
}
