package com.mediamind.repository;

import com.mediamind.entity.MeetingDecision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface MeetingDecisionRepository extends JpaRepository<MeetingDecision, Long> {
    List<MeetingDecision> findByContentIdOrderByTimestampSecondsAsc(Long contentId);

    @Query("SELECT d FROM MeetingDecision d WHERE d.meeting.user.id = :userId AND (LOWER(d.title) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(d.description) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<MeetingDecision> searchUserDecisions(Long userId, String query);
}
