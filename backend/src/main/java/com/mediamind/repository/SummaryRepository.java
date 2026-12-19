package com.mediamind.repository;

import com.mediamind.entity.Summary;
import com.mediamind.entity.enums.SummaryType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SummaryRepository extends JpaRepository<Summary, Long> {
    List<Summary> findByContentIdAndUserIdOrderByUpdatedAtDesc(Long contentId, Long userId);
    Optional<Summary> findByIdAndUserId(Long id, Long userId);
    Optional<Summary> findByContentIdAndUserIdAndSummaryType(Long contentId, Long userId, SummaryType summaryType);
    long countByUserId(Long userId);
    List<Summary> findTop5ByUserIdOrderByCreatedAtDesc(Long userId);
    List<Summary> findTop10ByUserIdAndContentMarkdownContainingIgnoreCase(Long userId, String query);
}
