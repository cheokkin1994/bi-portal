package com.galaxy.biportal.security.oauth2;

/** Result of syncing Google OAuth / OIDC profile into {@link com.galaxy.biportal.access.domain.AppUser}. */
public record SavedGooglePrincipal(long userId, String displayName, boolean platformAdmin) {}
