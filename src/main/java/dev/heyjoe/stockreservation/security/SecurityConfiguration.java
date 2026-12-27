package dev.heyjoe.stockreservation.security;

import java.time.Instant;
import java.util.Objects;

import jakarta.servlet.DispatcherType;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.web.SecurityFilterChain;

@Configuration(proxyBeanMethods = false)
class SecurityConfiguration {

	private static final int MAX_SUBJECT_LENGTH = 255;

	@Bean
	SecurityFilterChain apiSecurity(HttpSecurity http, ProblemAuthenticationEntryPoint entryPoint,
			ProblemAccessDeniedHandler accessDenied,
			@Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer) throws Exception {
		return http
			.authorizeHttpRequests((requests) -> requests
				// Lets a failure keep its own status instead of turning into a 401.
				.dispatcherTypeMatchers(DispatcherType.ERROR)
				.permitAll()
				.requestMatchers("/actuator/health/**")
				.permitAll()
				.requestMatchers(HttpMethod.POST, "/fulfillment/orders")
				.hasRole(Roles.ORDER_SYSTEM)
				.requestMatchers(HttpMethod.POST, "/fulfillment/orders/*/cancel")
				.hasAnyRole(Roles.ORDER_SYSTEM, Roles.SUPERVISOR)
				.requestMatchers(HttpMethod.POST, "/fulfillment/**")
				.hasAnyRole(Roles.WORKER, Roles.SUPERVISOR)
				.requestMatchers("/fulfillment/**")
				.hasAnyRole(Roles.ORDER_SYSTEM, Roles.WORKER, Roles.SUPERVISOR)
				.requestMatchers("/picking/**")
				.hasAnyRole(Roles.WORKER, Roles.SUPERVISOR)
				.anyRequest()
				.authenticated())
			.oauth2ResourceServer((server) -> server.jwt(Customizer.withDefaults())
				.authenticationEntryPoint(entryPoint)
				.accessDeniedHandler(accessDenied)
				// Tells an AI assistant where its user can log in.
				.protectedResourceMetadata((metadata) -> metadata
					.protectedResourceMetadataCustomizer((resource) -> resource.authorizationServer(issuer))))
			.sessionManagement((session) -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
			// Browsers never attach bearer tokens by themselves, so there is no CSRF risk.
			.csrf(AbstractHttpConfigurer::disable)
			.build();
	}

	/**
	 * Applied on top of the signature, issuer, audience and time checks that Spring Boot
	 * configures. Those accept a token that never expires or that names no user.
	 */
	@Bean
	OAuth2TokenValidator<Jwt> requiredClaims() {
		return new DelegatingOAuth2TokenValidator<>(
				new JwtClaimValidator<Instant>(JwtClaimNames.EXP, Objects::nonNull),
				new JwtClaimValidator<String>(JwtClaimNames.SUB, (subject) -> subject != null && !subject.isBlank()
						&& subject.length() <= MAX_SUBJECT_LENGTH));
	}

}
