package com.mediamind.repository;

import com.mediamind.entity.Transcript;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TranscriptRepository extends JpaRepository<Transcript, Long> {
    Optional<Transcript> findByContentId(Long contentId);
    Optional<Transcript> findByContentIdAndContentUserId(Long contentId, Long userId);
}
