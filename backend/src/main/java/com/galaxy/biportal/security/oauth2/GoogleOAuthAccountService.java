package com.galaxy.biportal.security.oauth2;

import com.galaxy.biportal.access.domain.AppUser;
import com.galaxy.biportal.access.domain.IdentityProviderKind;
import com.galaxy.biportal.access.repository.AppUserRepository;
import java.time.OffsetDateTime;
import java.util.Objects;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GoogleOAuthAccountService {

    private final AppUserRepository appUserRepository;

    public GoogleOAuthAccountService(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    @Transactional
    public SavedGooglePrincipal syncGoogleUser(
            String subject, String emailNullable, String preferredDisplayName, String issuerUriNullable) {
        if (subject == null || subject.isBlank()) {
            throw new IllegalArgumentException("Google subject missing");
        }
        String trimmedSubject = subject.trim();
        Optional<AppUser> existing =
                appUserRepository.findByIdentityProviderAndExternalSubject(IdentityProviderKind.GOOGLE, trimmedSubject);

        String preferredName = preferredDisplayName != null ? preferredDisplayName.trim() : "";
        if ((preferredName.isBlank()) && emailNullable != null && !emailNullable.isBlank()) {
            preferredName = emailNullable.trim();
        }
        if (preferredName.isBlank()) {
            preferredName = "Google user " + trimmedSubject.substring(0, Math.min(trimmedSubject.length(), 8));
        }

        String issuer =
                issuerUriNullable == null ? "" : issuerUriNullable;
        AppUser user = existing.orElseGet(() -> {
            AppUser au = new AppUser();
            au.setUsername(uniqueUsername(trimmedSubject, emailNullable));
            au.setIdentityProvider(IdentityProviderKind.GOOGLE);
            au.setExternalSubject(trimmedSubject);
            return au;
        });
        user.setDisplayName(preferredName);
        if (emailNullable != null && !emailNullable.isBlank()) {
            user.setEmail(emailNullable.trim());
        }
        user.setExternalUpdatedAt(OffsetDateTime.now());
        if (!issuer.isEmpty() && issuer.length() <= 510) {
            user.setIdpIssuer(issuer);
        }
        user = appUserRepository.save(user);
        return new SavedGooglePrincipal(user.getId(), user.getDisplayName(), user.isGlobalAdmin());
    }

    private String uniqueUsername(String subject, String emailNullable) {
        if (emailNullable != null && !emailNullable.isBlank()) {
            String e = emailNullable.trim().toLowerCase();
            if (!appUserRepository.existsByUsername(e)) {
                return e;
            }
        }
        String base = ("google|" + subject).toLowerCase();
        String candidate = base;
        int seq = 0;
        while (appUserRepository.existsByUsername(candidate)) {
            seq++;
            candidate = base + "|" + seq;
        }
        return candidate.substring(0, Math.min(candidate.length(), 120));
    }

    /** Issuer URI string from OAuth2 provider metadata when available. */
    public static String issuerFromRegistration(String issuerUriMaybeNull) {
        return Objects.requireNonNullElse(issuerUriMaybeNull, "");
    }
}
