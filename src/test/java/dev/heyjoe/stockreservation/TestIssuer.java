package dev.heyjoe.stockreservation;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.function.Consumer;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;

/**
 * A minimal identity provider. It publishes its metadata and public key over HTTP, so the
 * application validates test tokens exactly as it would validate real ones. The keys are
 * generated for each run.
 */
public final class TestIssuer {

	private static final RSAKey KEY = generateKey();

	private static final RSAKey UNTRUSTED_KEY = generateKey();

	public static final String URI = start();

	private TestIssuer() {
	}

	public static String token(String subject) {
		return token(subject, (claims) -> {
		});
	}

	public static String token(String subject, Consumer<JWTClaimsSet.Builder> customizer) {
		return sign(KEY, subject, customizer);
	}

	/** Claims to be signed with the trusted key, but is not. */
	public static String forgedToken(String subject) {
		return sign(UNTRUSTED_KEY, subject, (claims) -> {
		});
	}

	private static String sign(RSAKey key, String subject, Consumer<JWTClaimsSet.Builder> customizer) {
		Instant now = Instant.now();
		JWTClaimsSet.Builder claims = new JWTClaimsSet.Builder().issuer(URI)
			.audience("stock-reservation-api")
			.subject(subject)
			.issueTime(Date.from(now))
			.expirationTime(Date.from(now.plusSeconds(300)));
		customizer.accept(claims);
		try {
			SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("test").build(),
					claims.build());
			jwt.sign(new RSASSASigner(key));
			return jwt.serialize();
		}
		catch (JOSEException ex) {
			throw new IllegalStateException(ex);
		}
	}

	private static RSAKey generateKey() {
		try {
			return new RSAKeyGenerator(2048).keyID("test").generate();
		}
		catch (JOSEException ex) {
			throw new IllegalStateException(ex);
		}
	}

	private static String start() {
		try {
			HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
			String uri = "http://localhost:" + server.getAddress().getPort();
			serve(server, "/.well-known/openid-configuration",
					"{\"issuer\":\"%s\",\"jwks_uri\":\"%s/jwks\"}".formatted(uri, uri));
			serve(server, "/jwks", new JWKSet(KEY.toPublicJWK()).toString());
			server.start();
			return uri;
		}
		catch (IOException ex) {
			throw new IllegalStateException(ex);
		}
	}

	private static void serve(HttpServer server, String path, String json) {
		byte[] body = json.getBytes(StandardCharsets.UTF_8);
		server.createContext(path, (exchange) -> {
			try (exchange) {
				exchange.getResponseHeaders().set("Content-Type", "application/json");
				exchange.sendResponseHeaders(200, body.length);
				exchange.getResponseBody().write(body);
			}
		});
	}

}
