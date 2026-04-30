package com.galaxy.biportal.security.oauth2;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.user.OAuth2User;

/**
 * OpenID login principal mapped to {@link com.galaxy.biportal.access.domain.AppUser#id}. Used by audits and coarse authorization.
 */
public final class AppOAuth2User implements OAuth2User {

    private final OAuth2User delegate;
    private final long appUserId;
    private final String actorLabel;
    private final Set<GrantedAuthority> authorities;

    public AppOAuth2User(OAuth2User delegate, long appUserId, String actorLabel, boolean platformAdmin) {
        this.delegate = delegate;
        this.appUserId = appUserId;
        this.actorLabel =
                actorLabel != null && !actorLabel.isBlank()
                        ? actorLabel.trim()
                        : String.valueOf(appUserId);
        LinkedHashSet<GrantedAuthority> a = new LinkedHashSet<>(delegate.getAuthorities());
        a.add(new SimpleGrantedAuthority(Roles.ROLE_APP_USER));
        if (platformAdmin) {
            a.add(new SimpleGrantedAuthority(Roles.ROLE_PLATFORM_ADMIN));
        }
        this.authorities = Set.copyOf(a);
    }

    public long appUserId() {
        return appUserId;
    }

    /** Display string for audits (preferred over spoofable HTTP headers). */
    public String actorLabel() {
        return actorLabel;
    }

    @Override
    public Map<String, Object> getAttributes() {
        return delegate.getAttributes();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getName() {
        return delegate.getName();
    }
}
