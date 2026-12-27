package dev.heyjoe.stockreservation.security;

import java.time.Instant;
import java.util.Date;
import java.util.stream.Stream;

import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import dev.heyjoe.stockreservation.IntegrationTest;
import dev.heyjoe.stockreservation.TestIssuer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.argumentSet;

class AuthenticationTest extends IntegrationTest {

	static Stream<Arguments> endpoints() {
		return Stream.of(Arguments.of(HttpMethod.GET, "/inventory"),
				Arguments.of(HttpMethod.GET, "/inventory/SKU-001"),
				Arguments.of(HttpMethod.GET, "/reservations"),
				Arguments.of(HttpMethod.POST, "/reservations"),
				Arguments.of(HttpMethod.GET, "/reservations/00000000-0000-0000-0000-000000000000"),
				Arguments.of(HttpMethod.DELETE, "/reservations/00000000-0000-0000-0000-000000000000"),
				Arguments.of(HttpMethod.POST, "/fulfillment/orders"),
				Arguments.of(HttpMethod.GET, "/picking/tasks"),
				Arguments.of(HttpMethod.GET, "/actuator/env"), Arguments.of(HttpMethod.GET, "/unknown"));
	}

	@ParameterizedTest
	@MethodSource("endpoints")
	void requestWithoutTokenIsRejected(HttpMethod method, String path) {
		this.anonymous.method(method)
			.uri(path)
			.exchange()
			.expectStatus()
			.isUnauthorized()
			.expectHeader()
			.valueMatches(HttpHeaders.WWW_AUTHENTICATE, "Bearer.*")
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON)
			.expectBody()
			.json("""
					{"status":401,"title":"Unauthorized","detail":"A valid bearer token is required."}
					""");
	}

	static Stream<Arguments> invalidTokens() {
		Instant now = Instant.now();
		return Stream.of(argumentSet("garbage", "not-a-token"),
				argumentSet("signed with another key", TestIssuer.forgedToken("alice")),
				argumentSet("unsigned",
						new PlainJWT(new JWTClaimsSet.Builder().issuer(TestIssuer.URI)
							.subject("alice")
							.audience("stock-reservation-api")
							.expirationTime(Date.from(now.plusSeconds(300)))
							.build()).serialize()),
				argumentSet("expired",
						TestIssuer.token("alice", (claims) -> claims.issueTime(Date.from(now.minusSeconds(600)))
							.expirationTime(Date.from(now.minusSeconds(300))))),
				argumentSet("not valid yet",
						TestIssuer.token("alice", (claims) -> claims.notBeforeTime(Date.from(now.plusSeconds(200))))),
				argumentSet("never expires", TestIssuer.token("alice", (claims) -> claims.expirationTime(null))),
				argumentSet("another issuer",
						TestIssuer.token("alice", (claims) -> claims.issuer("https://issuer.example.com"))),
				argumentSet("another audience", TestIssuer.token("alice", (claims) -> claims.audience("another-api"))),
				argumentSet("no audience",
						TestIssuer.token("alice", (claims) -> claims.audience((String) null))),
				argumentSet("no subject", TestIssuer.token(null)), argumentSet("blank subject", TestIssuer.token(" ")),
				argumentSet("subject too long to store", TestIssuer.token("a".repeat(256))));
	}

	@ParameterizedTest
	@MethodSource("invalidTokens")
	void invalidTokenIsRejectedWithoutChangingStock(String token) {
		this.anonymous.post()
			.uri("/reservations")
			.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
			.contentType(MediaType.APPLICATION_JSON)
			.body("{\"sku\":\"SKU-001\",\"quantity\":1}")
			.exchange()
			.expectStatus()
			.isUnauthorized()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);

		assertThat(available("SKU-001")).isEqualTo(5);
		assertThat(reservations("SKU-001", "ACTIVE")).isZero();
	}

	@Test
	void healthNeedsNoToken() {
		this.anonymous.get().uri("/actuator/health").exchange().expectStatus().isOk();
	}

}
