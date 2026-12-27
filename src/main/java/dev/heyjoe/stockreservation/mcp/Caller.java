package dev.heyjoe.stockreservation.mcp;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** The user for whom the assistant works, always taken from the validated token. */
public final class Caller {

	private Caller() {
	}

	public static JwtAuthenticationToken current() {
		return (JwtAuthenticationToken) SecurityContextHolder.getContext().getAuthentication();
	}

}
