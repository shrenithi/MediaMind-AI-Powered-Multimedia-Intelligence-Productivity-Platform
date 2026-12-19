package com.mediamind.repository;

import com.mediamind.entity.ProcessingJob;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProcessingJobRepository extends JpaRepository<ProcessingJob, Long> {
    Optional<ProcessingJob> findTopByContentIdOrderByCreatedAtDesc(Long contentId);
    List<ProcessingJob> findByContentIdAndUserIdOrderByCreatedAtDesc(Long contentId, Long userId);
    List<ProcessingJob> findTop10ByUserIdOrderByCreatedAtDesc(Long userId);
}
