package com.galaxy.biportal.security;

import com.galaxy.biportal.security.oauth2.Roles;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Method-security helpers so {@code @PreAuthorize} keeps previous open behaviour when OAuth login is turned off.
 */
@Component("biportalAuthz")
public class PortalAuthorization {

    @Value("${biportal.security.oauth2-login-enabled:false}")
    private boolean oauthLoginEnabled;

    public boolean platformAdminOrLegacyOpen() {
        if (!oauthLoginEnabled) {
            return true;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (!isInteractiveUser(auth)) {
            return false;
        }
        return auth.getAuthorities().stream()
                .anyMatch(a -> Roles.ROLE_PLATFORM_ADMIN.equals(a.getAuthority()));
    }

    public boolean authenticatedOrLegacyOpen() {
        if (!oauthLoginEnabled) {
            return true;
        }
        return isInteractiveUser(SecurityContextHolder.getContext().getAuthentication());
    }

    private static boolean isInteractiveUser(Authentication auth) {
        return auth != null
                && auth.isAuthenticated()
                && !(auth instanceof AnonymousAuthenticationToken);
    }
}
