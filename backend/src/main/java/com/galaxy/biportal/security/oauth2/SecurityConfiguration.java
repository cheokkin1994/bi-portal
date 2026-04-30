package com.galaxy.biportal.security.oauth2;

import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfiguration {

    @Value("${biportal.security.oauth2-login-enabled:false}")
    private boolean oauth2LoginEnabled;

    @Value("${biportal.security.oauth-success-redirect-uri:http://localhost:5173/}")
    private String oauthSuccessRedirectUri;

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration c = new CorsConfiguration();
        c.setAllowedOrigins(List.of("http://localhost:5173", "http://127.0.0.1:5173"));
        c.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        c.setAllowCredentials(true);
        c.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource s = new UrlBasedCorsConfigurationSource();
        s.registerCorsConfiguration("/**", c);
        return s;
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            ObjectProvider<ClientRegistrationRepository> clientRegistrations,
            ObjectProvider<PortalOidcUserLoader> portalOidcUserLoader,
            ObjectProvider<AppOAuth2UserService> appOAuth2UserService)
            throws Exception {
        http.csrf(csrf -> csrf.disable());
        http.cors(c -> {});
        http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED));

        if (!oauth2LoginEnabled) {
            http.authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }

        ClientRegistrationRepository registrationRepository = clientRegistrations.getIfAvailable();
        PortalOidcUserLoader oidcUserLoaderBean = portalOidcUserLoader.getIfAvailable();
        AppOAuth2UserService userServiceBean = appOAuth2UserService.getIfAvailable();
        if (registrationRepository == null || oidcUserLoaderBean == null || userServiceBean == null) {
            throw new IllegalStateException(
                    "biportal.security.oauth2-login-enabled=true but ClientRegistrationRepository or OAuth user loaders are missing");
        }

        AuthenticationSuccessHandler successHandler = buildOauthSuccessHandler();

        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/oauth2/**", "/login/oauth2/**")
                .permitAll()
                .requestMatchers(HttpMethod.GET, "/api/glossary/terms", "/api/glossary/terms/**")
                .permitAll()
                .requestMatchers(HttpMethod.GET, "/logout", "/login")
                .permitAll()
                .requestMatchers(HttpMethod.POST, "/logout")
                .permitAll()
                .requestMatchers("/api/me")
                .authenticated()
                .requestMatchers("/api/**")
                .authenticated()
                .anyRequest()
                .permitAll());

        http.oauth2Login(oauth -> oauth.clientRegistrationRepository(registrationRepository)
                .successHandler(successHandler)
                .userInfoEndpoint(ui -> ui.oidcUserService(oidcUserLoaderBean).userService(userServiceBean)));

        http.logout(lo -> lo.logoutRequestMatcher(new AntPathRequestMatcher("/logout"))
                .logoutSuccessUrl(oauthSuccessRedirectUri));
        http.exceptionHandling(eh -> eh.defaultAuthenticationEntryPointFor(
                new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED), new AntPathRequestMatcher("/api/**")));

        return http.build();
    }

    private AuthenticationSuccessHandler buildOauthSuccessHandler() {
        SimpleUrlAuthenticationSuccessHandler h = new SimpleUrlAuthenticationSuccessHandler();
        h.setDefaultTargetUrl(oauthSuccessRedirectUri);
        h.setAlwaysUseDefaultTargetUrl(true);
        return h;
    }
}
