package com.mediamind.repository;

import com.mediamind.entity.Bookmark;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BookmarkRepository extends JpaRepository<Bookmark, Long> {
    List<Bookmark> findByContentIdAndUserIdOrderByCreatedAtDesc(Long contentId, Long userId);
    List<Bookmark> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<Bookmark> findByIdAndUserId(Long id, Long userId);
}
