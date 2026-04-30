package com.galaxy.biportal.access.domain;

/**
 * Stored in {@code app_users.identity_provider}. Extend as needed when wiring IT IdP.
 */
public final class IdentityProviderKind {

    public static final String LOCAL = "LOCAL";
    /** OpenID Connect via Google. */
    public static final String GOOGLE = "GOOGLE";
    public static final String ENTRA_ID = "ENTRA_ID";
    public static final String AD_FS = "AD_FS";
    public static final String SAML = "SAML";

    private IdentityProviderKind() {
    }
}
