package com.mediamind.integration;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;

public interface StorageService {

    StoredFileInfo storeMediaFile(Long userId, MultipartFile file);

    StoredFileInfo storeAvatar(Long userId, MultipartFile file);

    Resource loadAsResource(String relativeStoragePath);

    Path resolvePath(String relativeStoragePath);

    void deleteIfExists(String relativeStoragePath);

    record StoredFileInfo(
            String originalFilename,
            String storedFilename,
            String relativePath,
            String mimeType,
            long sizeBytes,
            String sha256
    ) {
    }
}
