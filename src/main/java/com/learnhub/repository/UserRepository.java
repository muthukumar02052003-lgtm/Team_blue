package com.learnhub.repository;

import com.learnhub.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findFirstByEmailIgnoreCase(String email);
    Optional<User> findFirstByMobile(String mobile);
    java.util.List<User> findByRoleIgnoreCase(String role);
}
