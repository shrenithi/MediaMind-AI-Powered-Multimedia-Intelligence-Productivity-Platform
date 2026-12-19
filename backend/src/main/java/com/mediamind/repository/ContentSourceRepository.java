package com.mediamind.repository;

import com.mediamind.entity.ContentSource;
import com.mediamind.entity.enums.ProcessingStatus;
import com.mediamind.entity.enums.SourceType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.Optional;

public interface ContentSourceRepository extends JpaRepository<ContentSource, Long>, JpaSpecificationExecutor<ContentSource> {
    Optional<ContentSource> findByIdAndUserId(Long id, Long userId);
    Page<ContentSource> findByUserIdAndArchivedFalse(Long userId, Pageable pageable);
    long countByUserId(Long userId);
    long countByUserIdAndStatus(Long userId, ProcessingStatus status);
    long countByUserIdAndSourceType(Long userId, SourceType sourceType);
    List<ContentSource> findTop5ByUserIdOrderByCreatedAtDesc(Long userId);
    List<ContentSource> findTop8ByUserIdAndTitleContainingIgnoreCase(Long userId, String query);
}
