package com.galaxy.biportal.security.oauth2;

import java.util.LinkedHashSet;
import java.util.Objects;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Google with {@code openid} uses OIDC — Spring calls this service, not {@link AppOAuth2UserService} alone. Produces {@link
 * AppOidcUser} with {@link com.galaxy.biportal.access.domain.AppUser#id}.
 */
@Service
@ConditionalOnProperty(name = "biportal.security.oauth2-login-enabled", havingValue = "true")
public class PortalOidcUserLoader extends OidcUserService {

    private final GoogleOAuthAccountService accountService;
    private final BiportalOAuthGoogleProperties googleProps;

    public PortalOidcUserLoader(GoogleOAuthAccountService accountService, BiportalOAuthGoogleProperties googleProps) {
        super();
        this.accountService = accountService;
        this.googleProps = googleProps;
    }

    @Override
    public OidcUser loadUser(OidcUserRequest userRequest) throws OAuth2AuthenticationException {
        if (!Objects.equals(userRequest.getClientRegistration().getRegistrationId(), googleProps.getRegistrationId())) {
            throw new OAuth2AuthenticationException(
                    new OAuth2Error("invalid_client", "unsupported_registration_id", null));
        }
        OidcUser oidc = super.loadUser(userRequest);
        String issuer = Optional.ofNullable(oidc.getIdToken().getIssuer())
                .map(Object::toString)
                .orElse("");
        String display = "";
        if (StringUtils.hasText(oidc.getFullName())) {
            display = oidc.getFullName().trim();
        } else {
            StringBuilder sb = new StringBuilder();
            if (StringUtils.hasText(oidc.getGivenName())) {
                sb.append(oidc.getGivenName().trim());
            }
            if (StringUtils.hasText(oidc.getFamilyName())) {
                if (!sb.isEmpty()) {
                    sb.append(' ');
                }
                sb.append(oidc.getFamilyName().trim());
            }
            display = sb.toString().trim();
        }
        if (!StringUtils.hasText(display) && StringUtils.hasText(oidc.getEmail())) {
            display = oidc.getEmail().trim();
        }
        if (!StringUtils.hasText(display)) {
            String sub = oidc.getSubject();
            display = "Google user " + sub.substring(0, Math.min(sub.length(), 8));
        }

        SavedGooglePrincipal saved =
                accountService.syncGoogleUser(oidc.getSubject(), oidc.getEmail(), display, issuer);

        LinkedHashSet<GrantedAuthority> auths = new LinkedHashSet<>(oidc.getAuthorities());
        auths.add(new SimpleGrantedAuthority(Roles.ROLE_APP_USER));
        if (saved.platformAdmin()) {
            auths.add(new SimpleGrantedAuthority(Roles.ROLE_PLATFORM_ADMIN));
        }
        return new AppOidcUser(auths, oidc.getIdToken(), oidc.getUserInfo(), saved.userId(), saved.displayName());
    }
}
