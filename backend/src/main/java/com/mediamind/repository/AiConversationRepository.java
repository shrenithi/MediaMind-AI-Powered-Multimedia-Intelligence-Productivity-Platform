package com.mediamind.repository;

import com.mediamind.entity.AiConversation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AiConversationRepository extends JpaRepository<AiConversation, Long> {
    List<AiConversation> findByUserIdAndContentIdOrderByUpdatedAtDesc(Long userId, Long contentId);
    List<AiConversation> findByUserIdOrderByUpdatedAtDesc(Long userId);
    Optional<AiConversation> findByIdAndUserId(Long id, Long userId);
}
