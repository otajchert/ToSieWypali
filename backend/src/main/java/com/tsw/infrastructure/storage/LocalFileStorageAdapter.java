package com.tsw.infrastructure.storage;

import com.tsw.exception.StorageOperationException;
import com.tsw.storage.FileStorage;
import com.tsw.storage.FileUpload;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

@Component
public class LocalFileStorageAdapter implements FileStorage {

    private static final Logger LOGGER = LoggerFactory.getLogger(LocalFileStorageAdapter.class);

    private final Path rootDirectory;
    private final String publicUrlPrefix;

    public LocalFileStorageAdapter(
            @Value("${storage.local.directory}") String rootDirectory,
            @Value("${storage.local.public-url:/uploads}") String publicUrl) {
        this.rootDirectory = Path.of(rootDirectory).toAbsolutePath().normalize();
        this.publicUrlPrefix = publicUrl.trim().replaceAll("/+$", "") + "/";
    }

    @Override
    public String upload(FileUpload file, String objectPath) {
        Path target = resolve(objectPath);
        try {
            Files.createDirectories(target.getParent());
            Files.write(target, file.content());
        } catch (IOException exception) {
            throw new StorageOperationException(exception);
        }
        return publicUrlPrefix + objectPath;
    }

    @Override
    public void delete(String publicUrl) {
        if (publicUrl == null || !publicUrl.startsWith(publicUrlPrefix)) return;

        String objectPath = publicUrl.substring(publicUrlPrefix.length());
        try {
            Files.deleteIfExists(resolve(objectPath));
        } catch (IOException | StorageOperationException exception) {
            LOGGER.warn("Could not delete stored file {}", objectPath, exception);
        }
    }

    private Path resolve(String objectPath) {
        Path target = rootDirectory.resolve(objectPath).normalize();
        if (!target.startsWith(rootDirectory) || target.equals(rootDirectory)) {
            throw new StorageOperationException("Nieprawidłowa ścieżka pliku");
        }
        return target;
    }
}
