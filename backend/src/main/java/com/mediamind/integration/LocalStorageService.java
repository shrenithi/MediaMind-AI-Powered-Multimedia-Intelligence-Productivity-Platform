package com.mediamind.integration;

import com.mediamind.config.AppProperties;
import com.mediamind.exception.BadRequestException;
import com.mediamind.exception.ResourceNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
public class LocalStorageService implements StorageService {

    private static final Set<String> ALLOWED_MEDIA_EXTENSIONS = Set.of(
            "mp3", "wav", "m4a", "ogg", "mp4", "mov", "webm"
    );

    private static final Set<String> ALLOWED_IMAGE_EXTENSIONS = Set.of(
            "png", "jpg", "jpeg", "webp"
    );

    private static final Set<String> ALLOWED_MEDIA_MIME_PREFIXES = Set.of(
            "audio/", "video/", "application/octet-stream", "application/ogg"
    );

    private final Path rootLocation;
    private final long maxFileSizeBytes;

    public LocalStorageService(AppProperties properties) {
        this.rootLocation = Paths.get(properties.getStorage().getRoot()).toAbsolutePath().normalize();
        this.maxFileSizeBytes = properties.getStorage().getMaxFileSizeBytes();
        try {
            Files.createDirectories(rootLocation.resolve("uploads"));
            Files.createDirectories(rootLocation.resolve("avatars"));
            Files.createDirectories(rootLocation.resolve("temp"));
        } catch (IOException e) {
            throw new IllegalStateException("Failed to initialize storage directories", e);
        }
    }

    @Override
    public StoredFileInfo storeMediaFile(Long userId, MultipartFile file) {
        validateNotEmpty(file);
        String original = sanitizeFilename(file.getOriginalFilename());
        String ext = getExtension(original);
        if (!ALLOWED_MEDIA_EXTENSIONS.contains(ext)) {
            throw new BadRequestException("Unsupported file format '." + ext + "'. Supported: MP3, WAV, M4A, OGG, MP4, MOV, WebM");
        }
        String mimeType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";
        boolean mimeAllowed = ALLOWED_MEDIA_MIME_PREFIXES.stream().anyMatch(mimeType.toLowerCase(Locale.ROOT)::startsWith);
        if (!mimeAllowed) {
            throw new BadRequestException("Unsupported MIME type: " + mimeType);
        }
        return storeInSubdir("uploads/user_" + userId, original, ext, mimeType, file);
    }

    @Override
    public StoredFileInfo storeAvatar(Long userId, MultipartFile file) {
        validateNotEmpty(file);
        if (file.getSize() > 5 * 1024 * 1024L) {
            throw new BadRequestException("Avatar image must be 5MB or smaller");
        }
        String original = sanitizeFilename(file.getOriginalFilename());
        String ext = getExtension(original);
        if (!ALLOWED_IMAGE_EXTENSIONS.contains(ext)) {
            throw new BadRequestException("Unsupported avatar format. Allowed: PNG, JPG, JPEG, WEBP");
        }
        String mimeType = file.getContentType() != null ? file.getContentType() : "image/" + ext;
        if (!mimeType.toLowerCase(Locale.ROOT).startsWith("image/")) {
            throw new BadRequestException("Invalid image MIME type");
        }
        return storeInSubdir("avatars/user_" + userId, original, ext, mimeType, file);
    }

    private void validateNotEmpty(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded file is empty");
        }
        if (file.getSize() > maxFileSizeBytes) {
            throw new BadRequestException("File exceeds maximum allowed size limit");
        }
    }

    private StoredFileInfo storeInSubdir(String subdir, String original, String ext, String mimeType, MultipartFile file) {
        String storedName = UUID.randomUUID() + "." + ext;
        String relativePath = subdir + "/" + storedName;
        Path target = resolveSafe(relativePath);
        try {
            Files.createDirectories(target.getParent());
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
            String sha256 = computeSha256(target);
            return new StoredFileInfo(original, storedName, relativePath, mimeType, file.getSize(), sha256);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to store uploaded file", e);
        }
    }

    @Override
    public Resource loadAsResource(String relativeStoragePath) {
        try {
            Path file = resolveSafe(relativeStoragePath);
            if (!Files.exists(file) || !Files.isReadable(file)) {
                throw new ResourceNotFoundException("Stored file not found");
            }
            return new UrlResource(file.toUri());
        } catch (MalformedURLException e) {
            throw new ResourceNotFoundException("Invalid stored file path");
        }
    }

    @Override
    public Path resolvePath(String relativeStoragePath) {
        return resolveSafe(relativeStoragePath);
    }

    @Override
    public void deleteIfExists(String relativeStoragePath) {
        if (!StringUtils.hasText(relativeStoragePath)) {
            return;
        }
        try {
            Path file = resolveSafe(relativeStoragePath);
            Files.deleteIfExists(file);
        } catch (Exception e) {
            log.warn("Failed to delete file at {}: {}", relativeStoragePath, e.getMessage());
        }
    }

    private Path resolveSafe(String relativePath) {
        Path normalized = rootLocation.resolve(relativePath).normalize();
        if (!normalized.startsWith(rootLocation)) {
            throw new BadRequestException("Invalid storage path");
        }
        return normalized;
    }

    private String sanitizeFilename(String filename) {
        String cleaned = StringUtils.cleanPath(filename != null ? filename : "upload.bin");
        int lastSlash = Math.max(cleaned.lastIndexOf('/'), cleaned.lastIndexOf('\\'));
        if (lastSlash >= 0) {
            cleaned = cleaned.substring(lastSlash + 1);
        }
        return cleaned.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String getExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        if (idx < 0 || idx == filename.length() - 1) {
            throw new BadRequestException("File must have a valid extension");
        }
        return filename.substring(idx + 1).toLowerCase(Locale.ROOT);
    }

    private String computeSha256(Path file) {
        try (InputStream in = Files.newInputStream(file)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[8192];
            int read;
            while ((read = in.read(buffer)) != -1) {
                md.update(buffer, 0, read);
            }
            return HexFormat.of().formatHex(md.digest());
        } catch (IOException | NoSuchAlgorithmException e) {
            return null;
        }
    }
}
