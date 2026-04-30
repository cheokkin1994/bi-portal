package com.galaxy.biportal.security.oauth2;

import java.util.Collection;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.OidcUserInfo;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;

/**
 * {@link DefaultOidcUser} plus portal {@link #appUserId} for JWT-like session use (audits, /api/me). Google + {@code openid}
 * scope uses OIDC — Spring calls {@link AppOidcUserService}, not only {@link AppOAuth2UserService}.
 */
public final class AppOidcUser extends DefaultOidcUser {

    private final long appUserId;
    private final String actorLabel;

    public AppOidcUser(
            Collection<? extends GrantedAuthority> authorities,
            OidcIdToken idToken,
            OidcUserInfo userInfo,
            long appUserId,
            String actorLabel) {
        super(authorities, idToken, userInfo);
        this.appUserId = appUserId;
        this.actorLabel =
                actorLabel != null && !actorLabel.isBlank() ? actorLabel.trim() : String.valueOf(appUserId);
    }

    public long appUserId() {
        return appUserId;
    }

    public String actorLabel() {
        return actorLabel;
    }
}
