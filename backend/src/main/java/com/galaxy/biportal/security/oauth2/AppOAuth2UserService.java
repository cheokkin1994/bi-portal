package com.galaxy.biportal.security.oauth2;

import com.galaxy.biportal.access.domain.AppUser;
import com.galaxy.biportal.access.domain.IdentityProviderKind;
import com.galaxy.biportal.access.repository.AppUserRepository;
import java.time.OffsetDateTime;
import java.util.Objects;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * After Google returns a profile, find or create {@link AppUser} keyed by {@link IdentityProviderKind#GOOGLE} +
 * subject.
 */
@Service
@ConditionalOnProperty(name = "biportal.security.oauth2-login-enabled", havingValue = "true")
public class AppOAuth2UserService extends DefaultOAuth2UserService {

    private final AppUserRepository appUserRepository;

    public AppOAuth2UserService(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauth = super.loadUser(userRequest);
        if (!Objects.equals(userRequest.getClientRegistration().getRegistrationId(), "google")) {
            throw new OAuth2AuthenticationException(new OAuth2Error("invalid_client", "unsupported_registration_id", null));
        }
        String subject = oauth.getName();
        if (subject == null || subject.isBlank()) {
            throw new OAuth2AuthenticationException(new OAuth2Error("invalid_user_info_response", "missing_subject", null));
        }
        Optional<AppUser> existing = appUserRepository.findByIdentityProviderAndExternalSubject(
                IdentityProviderKind.GOOGLE, subject.trim());
        String email = oauth.getAttribute("email");
        String preferredName = oauth.getAttribute("name");
        if ((preferredName == null || preferredName.isBlank())
                && email != null && !email.isBlank()) {
            preferredName = email.trim();
        }
        if ((preferredName == null || preferredName.isBlank())) {
            preferredName = "Google user " + subject.substring(0, Math.min(subject.length(), 8));
        }
        String issuer =
                Objects.requireNonNullElse(userRequest.getClientRegistration().getProviderDetails().getIssuerUri(), "");
        AppUser user = existing.orElseGet(() -> {
            AppUser au = new AppUser();
            au.setUsername(uniqueUsername(subject, email));
            au.setIdentityProvider(IdentityProviderKind.GOOGLE);
            au.setExternalSubject(subject.trim());
            return au;
        });
        user.setDisplayName(preferredName.trim());
        if (email != null && !email.isBlank()) {
            user.setEmail(email.trim());
        }
        user.setExternalUpdatedAt(OffsetDateTime.now());
        if (issuer.length() <= 510) {
            user.setIdpIssuer(issuer);
        }
        user = appUserRepository.save(user);

        var wrapped = new DefaultOAuth2User(
                oauth.getAuthorities(),
                oauth.getAttributes(),
                userRequest.getClientRegistration().getProviderDetails().getUserInfoEndpoint().getUserNameAttributeName());
        return new AppOAuth2User(wrapped, user.getId(), user.getDisplayName(), user.isGlobalAdmin());
    }

    private String uniqueUsername(String subject, String email) {
        if (email != null && !email.isBlank()) {
            String e = email.trim().toLowerCase();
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
}
