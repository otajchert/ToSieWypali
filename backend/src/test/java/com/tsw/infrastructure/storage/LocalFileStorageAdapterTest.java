package com.tsw.infrastructure.storage;

import com.tsw.exception.StorageOperationException;
import com.tsw.storage.FileUpload;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.MediaType;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LocalFileStorageAdapterTest {

    @TempDir
    Path rootDirectory;

    private LocalFileStorageAdapter adapter;

    @BeforeEach
    void setUp() {
        adapter = new LocalFileStorageAdapter(rootDirectory.toString(), "/uploads/");
    }

    @Test
    void uploadWritesFileAndReturnsPublicUrl() throws IOException {
        byte[] fileContent = "image-content".getBytes(StandardCharsets.UTF_8);
        String objectPath = "products/test-image.png";

        String publicUrl = adapter.upload(
                new FileUpload("test-image.png", MediaType.IMAGE_PNG_VALUE, fileContent),
                objectPath
        );

        assertEquals("/uploads/" + objectPath, publicUrl);
        assertArrayEquals(fileContent, Files.readAllBytes(rootDirectory.resolve(objectPath)));
    }

    @Test
    void uploadRejectsPathOutsideRootDirectory() {
        FileUpload file = new FileUpload("file.jpg", MediaType.IMAGE_JPEG_VALUE, new byte[]{1});

        assertThrows(StorageOperationException.class, () -> adapter.upload(file, "../outside.jpg"));
        assertFalse(Files.exists(rootDirectory.resolveSibling("outside.jpg")));
    }

    @Test
    void deleteRemovesOnlyFilesFromConfiguredLocation() throws IOException {
        Path stored = Files.createDirectories(rootDirectory.resolve("products")).resolve("test-image.png");
        Files.write(stored, new byte[]{1});

        adapter.delete(null);
        adapter.delete("https://example.com/uploads/products/test-image.png");
        assertTrue(Files.exists(stored));

        adapter.delete("/uploads/products/test-image.png");
        assertFalse(Files.exists(stored));
    }

    @Test
    void deleteIgnoresMissingFileAndInvalidPath() {
        assertDoesNotThrow(() -> adapter.delete("/uploads/products/missing.png"));
        assertDoesNotThrow(() -> adapter.delete("/uploads/../outside.png"));
    }
}
