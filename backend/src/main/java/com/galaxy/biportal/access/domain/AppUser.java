package com.galaxy.biportal.access.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "app_users")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 120)
    private String username;

    @Column(name = "display_name", nullable = false, length = 200)
    private String displayName;

    @Column(name = "global_admin", nullable = false)
    private boolean globalAdmin;

    /** UPN / primary email from IdP; optional for LOCAL users. */
    @Column(length = 320)
    private String email;

    /** {@link IdentityProviderKind} or future values. */
    @Column(name = "identity_provider", length = 64)
    private String identityProvider;

    /** Stable user id from IdP (e.g. Entra {@code oid}). */
    @Column(name = "external_subject", length = 255)
    private String externalSubject;

    /** Directory / tenant id when applicable. */
    @Column(name = "external_tenant_id", length = 64)
    private String externalTenantId;

    /** OIDC {@code iss} or SAML entity id. */
    @Column(name = "idp_issuer", length = 512)
    private String idpIssuer;

    /** Last profile sync from corporate directory, if implemented. */
    @Column(name = "external_updated_at")
    private OffsetDateTime externalUpdatedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getDisplayName() {
        return displayName;
    }

    public boolean isGlobalAdmin() {
        return globalAdmin;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    public String getEmail() {
        return email;
    }

    public String getIdentityProvider() {
        return identityProvider;
    }

    public String getExternalSubject() {
        return externalSubject;
    }

    public String getExternalTenantId() {
        return externalTenantId;
    }

    public String getIdpIssuer() {
        return idpIssuer;
    }

    public OffsetDateTime getExternalUpdatedAt() {
        return externalUpdatedAt;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public void setGlobalAdmin(boolean globalAdmin) {
        this.globalAdmin = globalAdmin;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public void setIdentityProvider(String identityProvider) {
        this.identityProvider = identityProvider;
    }

    public void setExternalSubject(String externalSubject) {
        this.externalSubject = externalSubject;
    }

    public void setExternalTenantId(String externalTenantId) {
        this.externalTenantId = externalTenantId;
    }

    public void setIdpIssuer(String idpIssuer) {
        this.idpIssuer = idpIssuer;
    }

    public void setExternalUpdatedAt(OffsetDateTime externalUpdatedAt) {
        this.externalUpdatedAt = externalUpdatedAt;
    }
}
