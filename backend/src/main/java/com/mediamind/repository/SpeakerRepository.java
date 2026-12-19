package com.mediamind.repository;

import com.mediamind.entity.Speaker;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SpeakerRepository extends JpaRepository<Speaker, Long> {
    List<Speaker> findByContentId(Long contentId);
    Optional<Speaker> findByContentIdAndSpeakerLabel(Long contentId, String speakerLabel);
}
