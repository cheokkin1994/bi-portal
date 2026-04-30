package com.galaxy.biportal.security.oauth2;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.StringUtils;

/**
 * Google OpenID Connect OAuth client — values come from {@code application.yml} / environment; do not commit real secrets to git.
 */
@ConfigurationProperties(prefix = "biportal.security.oauth.google")
public class BiportalOAuthGoogleProperties implements InitializingBean {

    /**
     * Registration id used in URLs like {@code /oauth2/authorization/{registrationId}}.
     */
    private String registrationId = "google";

    private String clientId = "";

    private String clientSecret = "";

    private String redirectUri = "{baseUrl}/login/oauth2/code/{registrationId}";

    private String authorizationUri = "https://accounts.google.com/o/oauth2/v2/auth";

    private String tokenUri = "https://www.googleapis.com/oauth2/v4/token";

    private String userInfoUri = "https://www.googleapis.com/oauth2/v3/userinfo";

    private String issuerUri = "https://accounts.google.com";

    private String jwkSetUri = "https://www.googleapis.com/oauth2/v3/certs";

    private String userNameAttributeName = "sub";

    @Override
    public void afterPropertiesSet() {
        if (!StringUtils.hasText(clientId) || !StringUtils.hasText(clientSecret)) {
            throw new IllegalStateException(
                    "When biportal.security.oauth2-login-enabled=true, set biportal.security.oauth.google.client-id and "
                            + "client-secret (for example via environment variables BIPORTAL_GOOGLE_CLIENT_ID and "
                            + "BIPORTAL_GOOGLE_CLIENT_SECRET). Do not commit real secret values to the repository.");
        }
    }

    public String getRegistrationId() {
        return registrationId;
    }

    public void setRegistrationId(String registrationId) {
        this.registrationId = registrationId;
    }

    public String getClientId() {
        return clientId;
    }

    public void setClientId(String clientId) {
        this.clientId = clientId;
    }

    public String getClientSecret() {
        return clientSecret;
    }

    public void setClientSecret(String clientSecret) {
        this.clientSecret = clientSecret;
    }

    public String getRedirectUri() {
        return redirectUri;
    }

    public void setRedirectUri(String redirectUri) {
        this.redirectUri = redirectUri;
    }

    public String getAuthorizationUri() {
        return authorizationUri;
    }

    public void setAuthorizationUri(String authorizationUri) {
        this.authorizationUri = authorizationUri;
    }

    public String getTokenUri() {
        return tokenUri;
    }

    public void setTokenUri(String tokenUri) {
        this.tokenUri = tokenUri;
    }

    public String getUserInfoUri() {
        return userInfoUri;
    }

    public void setUserInfoUri(String userInfoUri) {
        this.userInfoUri = userInfoUri;
    }

    public String getIssuerUri() {
        return issuerUri;
    }

    public void setIssuerUri(String issuerUri) {
        this.issuerUri = issuerUri;
    }

    public String getJwkSetUri() {
        return jwkSetUri;
    }

    public void setJwkSetUri(String jwkSetUri) {
        this.jwkSetUri = jwkSetUri;
    }

    public String getUserNameAttributeName() {
        return userNameAttributeName;
    }

    public void setUserNameAttributeName(String userNameAttributeName) {
        this.userNameAttributeName = userNameAttributeName;
    }
}
