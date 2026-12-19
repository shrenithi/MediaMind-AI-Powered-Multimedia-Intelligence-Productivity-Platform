package com.mediamind.repository;

import com.mediamind.entity.Meeting;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MeetingRepository extends JpaRepository<Meeting, Long> {
    Optional<Meeting> findByContentIdAndUserId(Long contentId, Long userId);
    List<Meeting> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<Meeting> findByIdAndUserId(Long id, Long userId);
}
