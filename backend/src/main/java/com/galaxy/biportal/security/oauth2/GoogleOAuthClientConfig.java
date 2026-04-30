package com.galaxy.biportal.security.oauth2;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;

@Configuration
@ConditionalOnProperty(name = "biportal.security.oauth2-login-enabled", havingValue = "true")
@EnableConfigurationProperties(BiportalOAuthGoogleProperties.class)
public class GoogleOAuthClientConfig {

    @Bean
    ClientRegistrationRepository googleClientRegistrationRepository(BiportalOAuthGoogleProperties google) {
        ClientRegistration registration = CommonOAuth2Provider.GOOGLE.getBuilder(google.getRegistrationId())
                .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_BASIC)
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .clientId(google.getClientId())
                .clientSecret(google.getClientSecret())
                .redirectUri(google.getRedirectUri())
                .scope("openid", "profile", "email")
                .build();
        return new InMemoryClientRegistrationRepository(registration);
    }
}
