package com.learnhub.controller;

import com.learnhub.model.User;
import com.learnhub.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*") // In production configure properly
public class AuthController {

    @Autowired
    private UserRepository userRepository;

    @PostMapping("/register")
    public ResponseEntity<?> registerStudent(@Valid @RequestBody User user) {
        // Validate required fields
        if (user.getFirstName() == null || user.getFirstName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "First name is required"));
        }
        if (user.getLastName() == null || user.getLastName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Last name is required"));
        }
        if (user.getEmail() == null || user.getEmail().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email is required"));
        }
        if (user.getMobile() == null || user.getMobile().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mobile number is required"));
        }

        // Validate mobile number format
        if (!user.getMobile().matches("^\\+91[6789]\\d{9}$")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid mobile number starting with 6, 7, 8, or 9."));
        }
        if (user.getPassword() == null || user.getPassword().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Password is required"));
        }

        if(userRepository.findFirstByEmailIgnoreCase(user.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email already exists"));
        }
        
        if(userRepository.findFirstByMobile(user.getMobile()).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mobile number already exists"));
        }
        
        user.setRole("STUDENT");
        // Trim whitespace from fields
        user.setFirstName(user.getFirstName().trim());
        user.setLastName(user.getLastName().trim());
        user.setEmail(user.getEmail().trim().toLowerCase());
        user.setMobile(user.getMobile().trim());
        // In real app, password must be hashed using BCrypt.
        userRepository.save(user);
        
        return ResponseEntity.ok(Map.of("message", "Account created successfully"));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        String email = credentials.get("email");
        String password = credentials.get("password");

        // Basic Admin Check (Hardcoded as per requirement/schema logic)
        if (email != null && password != null && "admin".equalsIgnoreCase(email.trim()) && "Admin@2026".equals(password.trim())) {
            Map<String, Object> adminResponse = new HashMap<>();
            adminResponse.put("message", "Admin login successful");
            adminResponse.put("role", "ADMIN");
            return ResponseEntity.ok(adminResponse);
        }

        Optional<User> userOpt = userRepository.findFirstByEmailIgnoreCase(email);
        
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            // Basic plain text check - use BCrypt in production
            if (user.getPassword().equals(password)) {
                Map<String, Object> response = new HashMap<>();
                response.put("message", "Login successful");
                response.put("role", user.getRole());
                response.put("userId", user.getId());
                response.put("name", user.getFirstName() + " " + user.getLastName());
                return ResponseEntity.ok(response);
            }
        }
        return ResponseEntity.status(401).body(Map.of("message", "Invalid credentials. Received email: '" + email + "'"));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> request) {
        String email = request.get("email");
        String newPassword = request.get("newPassword");
        
        Optional<User> userOpt = userRepository.findFirstByEmailIgnoreCase(email);
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            user.setPassword(newPassword);
            userRepository.save(user);
            return ResponseEntity.ok(Map.of("message", "Password reset successfully"));
        }
        return ResponseEntity.status(404).body(Map.of("message", "User not found"));
    }
}
