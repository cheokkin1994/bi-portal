package com.galaxy.biportal.access.repository;

import com.galaxy.biportal.access.domain.AppUser;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByUsername(String username);

    boolean existsByUsername(String username);

    Optional<AppUser> findByIdentityProviderAndExternalSubject(String identityProvider, String externalSubject);
}
