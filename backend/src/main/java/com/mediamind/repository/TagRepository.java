package com.mediamind.repository;

import com.mediamind.entity.Tag;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TagRepository extends JpaRepository<Tag, Long> {
    List<Tag> findByUserIdOrderByNameAsc(Long userId);
    Optional<Tag> findByUserIdAndNameIgnoreCase(Long userId, String name);
    Optional<Tag> findByIdAndUserId(Long id, Long userId);
}
