package com.mediamind;

import com.mediamind.config.AppProperties;
import com.mediamind.exception.BadRequestException;
import com.mediamind.integration.LocalStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LocalStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void rejectsUnsupportedExtensionAndPathTraversal() {
        AppProperties props = new AppProperties();
        props.getStorage().setRoot(tempDir.toString());
        LocalStorageService storage = new LocalStorageService(props);

        MockMultipartFile exe = new MockMultipartFile("file", "bad.exe", "application/octet-stream", "x".getBytes());
        assertThatThrownBy(() -> storage.storeMediaFile(1L, exe))
                .isInstanceOf(BadRequestException.class);

        assertThatThrownBy(() -> storage.resolvePath("../../etc/passwd"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void storesValidAudioWithSanitizedNameAndChecksum() {
        AppProperties props = new AppProperties();
        props.getStorage().setRoot(tempDir.toString());
        LocalStorageService storage = new LocalStorageService(props);

        MockMultipartFile mp3 = new MockMultipartFile("file", "../weird name.mp3", "audio/mpeg", "audio-bytes".getBytes());
        var info = storage.storeMediaFile(42L, mp3);

        assertThat(info.relativePath()).startsWith("uploads/user_42/");
        assertThat(info.sha256()).hasSize(64);
        assertThat(storage.loadAsResource(info.relativePath()).exists()).isTrue();
    }
}
