package com.galaxy.biportal.security.oauth2;

public final class Roles {

    /** Any logged-in portal user mapped to {@code app_users}. */
    public static final String ROLE_APP_USER = "ROLE_APP_USER";

    /** Matches {@link com.galaxy.biportal.access.domain.AppUser#globalAdmin}. */
    public static final String ROLE_PLATFORM_ADMIN = "ROLE_PLATFORM_ADMIN";

    private Roles() {}
}
