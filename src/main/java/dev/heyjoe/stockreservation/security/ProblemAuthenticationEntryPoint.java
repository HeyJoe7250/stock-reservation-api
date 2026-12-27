package dev.heyjoe.stockreservation.security;

import java.io.IOException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/** Adds the API's usual problem body to the standard bearer token challenge. */
@Component
class ProblemAuthenticationEntryPoint implements AuthenticationEntryPoint {

	private final BearerTokenAuthenticationEntryPoint bearerChallenge = new BearerTokenAuthenticationEntryPoint();

	private final JsonMapper json;

	ProblemAuthenticationEntryPoint(JsonMapper json) {
		this.json = json;
		this.bearerChallenge.setResourceMetadataParameterResolver(ProblemAuthenticationEntryPoint::metadataOf);
	}

	/** RFC 9728: a client may only use this document if it is about the address it called. */
	private static String metadataOf(HttpServletRequest request) {
		return ServletUriComponentsBuilder.fromContextPath(request)
			.path("/.well-known/oauth-protected-resource")
			.path(request.getRequestURI().substring(request.getContextPath().length()))
			.build()
			.toUriString();
	}

	@Override
	public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException exception)
			throws IOException {
		this.bearerChallenge.commence(request, response, exception);
		response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		this.json.writeValue(response.getOutputStream(), ProblemDetail
			.forStatusAndDetail(HttpStatus.valueOf(response.getStatus()), "A valid bearer token is required."));
	}

}
