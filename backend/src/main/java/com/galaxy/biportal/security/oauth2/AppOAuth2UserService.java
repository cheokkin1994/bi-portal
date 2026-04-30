package com.galaxy.biportal.security.oauth2;

import java.util.Objects;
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
 * Non-OIDC OAuth2 user path. Google with {@code openid} uses {@link PortalOidcUserLoader} instead; this remains for
 * completeness.
 */
@Service
@ConditionalOnProperty(name = "biportal.security.oauth2-login-enabled", havingValue = "true")
public class AppOAuth2UserService extends DefaultOAuth2UserService {

    private final GoogleOAuthAccountService accountService;
    private final BiportalOAuthGoogleProperties googleOAuth;

    public AppOAuth2UserService(GoogleOAuthAccountService accountService, BiportalOAuthGoogleProperties googleOAuth) {
        this.accountService = accountService;
        this.googleOAuth = googleOAuth;
    }

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        if (!Objects.equals(userRequest.getClientRegistration().getRegistrationId(), googleOAuth.getRegistrationId())) {
            throw new OAuth2AuthenticationException(new OAuth2Error("invalid_client", "unsupported_registration_id", null));
        }
        OAuth2User oauth = super.loadUser(userRequest);
        String subject = oauth.getName();
        if (subject == null || subject.isBlank()) {
            throw new OAuth2AuthenticationException(new OAuth2Error("invalid_user_info_response", "missing_subject", null));
        }
        String email = oauth.getAttribute("email");
        String preferredName = oauth.getAttribute("name");
        if ((preferredName == null || preferredName.isBlank()) && email != null && !email.isBlank()) {
            preferredName = email.trim();
        }
        if (preferredName == null || preferredName.isBlank()) {
            preferredName =
                    "Google user " + subject.trim().substring(0, Math.min(subject.trim().length(), 8));
        }
        String issuer = GoogleOAuthAccountService.issuerFromRegistration(
                userRequest.getClientRegistration().getProviderDetails().getIssuerUri());
        SavedGooglePrincipal saved =
                accountService.syncGoogleUser(subject.trim(), email, preferredName.trim(), issuer);
        String nameAttr =
                userRequest.getClientRegistration().getProviderDetails().getUserInfoEndpoint().getUserNameAttributeName();
        var wrapped = new DefaultOAuth2User(oauth.getAuthorities(), oauth.getAttributes(), nameAttr);
        return new AppOAuth2User(wrapped, saved.userId(), saved.displayName(), saved.platformAdmin());
    }
}
