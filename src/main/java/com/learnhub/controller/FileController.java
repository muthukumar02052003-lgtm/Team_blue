package com.learnhub.controller;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/files")
@CrossOrigin(origins = "*")
public class FileController {

    private final Path fileStorageLocation;

    public FileController() {
        // Try to use static/uploads directory first, fallback to uploads next to JAR
        Path primaryPath = Paths.get("src/main/resources/static/uploads").toAbsolutePath().normalize();
        Path fallbackPath = Paths.get(System.getProperty("user.dir"), "uploads").toAbsolutePath().normalize();

        Path chosenPath = primaryPath;
        try {
            Files.createDirectories(primaryPath);
        } catch (Exception ex) {
            chosenPath = fallbackPath;
            try {
                Files.createDirectories(fallbackPath);
            } catch (Exception ex2) {
                throw new RuntimeException("Could not create the directory where the uploaded files will be stored.", ex2);
            }
        }

        this.fileStorageLocation = chosenPath;
    }

    @PostMapping("/upload")
    public ResponseEntity<Map<String, String>> uploadFile(@RequestParam("file") MultipartFile file) {
        String originalFileName = file.getOriginalFilename();
        if (originalFileName != null) {
            originalFileName = StringUtils.cleanPath(originalFileName);
            int lastUnixPos = originalFileName.lastIndexOf('/');
            int lastWindowsPos = originalFileName.lastIndexOf('\\');
            int index = Math.max(lastUnixPos, lastWindowsPos);
            if (index >= 0) {
                originalFileName = originalFileName.substring(index + 1);
            }
        } else {
            originalFileName = "uploaded_file";
        }
        String fileName = UUID.randomUUID().toString() + "_" + originalFileName;

        try {
            if (fileName.contains("..")) {
                throw new RuntimeException("Sorry! Filename contains invalid path sequence " + fileName);
            }

            Path targetLocation = this.fileStorageLocation.resolve(fileName);
            Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

            String fileDownloadUri = "/api/files/" + fileName;
            
            Map<String, String> response = new HashMap<>();
            response.put("url", fileDownloadUri);
            response.put("fileName", originalFileName);

            return ResponseEntity.ok(response);
        } catch (IOException ex) {
            throw new RuntimeException("Could not store file " + fileName + ". Please try again!", ex);
        }
    }

    @GetMapping("/{fileName:.+}")
    public ResponseEntity<Resource> downloadFile(@PathVariable String fileName) {
        try {
            Path filePath = this.fileStorageLocation.resolve(fileName).normalize();
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists()) {
                filePath = findFileBySuffix(fileName);
                if (filePath != null) {
                    resource = new UrlResource(filePath.toUri());
                }
            }
            if (resource.exists()) {
                String contentType = "application/octet-stream";
                if (fileName.endsWith(".pdf")) {
                    contentType = "application/pdf";
                } else if (fileName.endsWith(".ppt") || fileName.endsWith(".pptx")) {
                    contentType = "application/vnd.ms-powerpoint";
                }
                
                // Add header to allow inline viewing if supported (like PDFs)
                return ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(contentType))
                        .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + resource.getFilename() + "\"")
                        .body(resource);
            } else {
                return ResponseEntity.notFound().build();
            }
        } catch (Exception ex) {
            return ResponseEntity.internalServerError().build();
        }
    }

    private Path findFileBySuffix(String fileName) throws IOException {
        if (fileName == null || fileName.isBlank()) {
            return null;
        }
        try (var stream = Files.list(this.fileStorageLocation)) {
            return stream
                    .filter(path -> path.getFileName().toString().endsWith("_" + fileName))
                    .findFirst()
                    .orElse(null);
        }
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
        Map<String, String> response = new HashMap<>();
        response.put("error", "File size exceeds the maximum limit of 50MB.");
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(response);
    }
}
