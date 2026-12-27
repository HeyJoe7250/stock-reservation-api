package dev.heyjoe.stockreservation.fulfillment;

import java.util.Objects;

import org.springframework.security.oauth2.core.oidc.StandardClaimNames;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Who asks for a change, always taken from the validated token.
 * @param subject never changes and is unique
 * @param name for people who read the history
 */
record Actor(String subject, String name) {

	static Actor from(Jwt token) {
		String name = token.getClaimAsString(StandardClaimNames.PREFERRED_USERNAME);
		return new Actor(token.getSubject(), Objects.requireNonNullElse(name, token.getSubject()));
	}

}
