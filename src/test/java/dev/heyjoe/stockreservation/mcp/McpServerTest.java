package dev.heyjoe.stockreservation.mcp;

import java.util.List;

import dev.heyjoe.stockreservation.TestIssuer;
import org.junit.jupiter.api.Test;

import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;

class McpServerTest extends McpTest {

	@LocalServerPort
	private int port;

	@Test
	void assistantWithoutLoginIsToldWhereToFindTheLogin() {
		listTools(this.anonymous).expectStatus()
			.isUnauthorized()
			.expectHeader()
			.valueEquals(HttpHeaders.WWW_AUTHENTICATE, "Bearer resource_metadata=\"http://localhost:" + this.port
					+ "/.well-known/oauth-protected-resource/mcp\"");
	}

	@Test
	void metadataNamesTheLoginServer() {
		this.anonymous.get()
			.uri("/.well-known/oauth-protected-resource/mcp")
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.resource")
			.isEqualTo("http://localhost:" + this.port + "/mcp")
			.jsonPath("$.authorization_servers")
			.isEqualTo(List.of(TestIssuer.URI));
	}

	@Test
	void tokenForAnotherApplicationIsRefused() {
		String token = TestIssuer.token("alice", (claims) -> claims.audience("another-api"));

		callTool(this.anonymous.mutate().defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + token).build(),
				"stock_search_products", "{}")
			.expectStatus()
			.isUnauthorized();
	}

	@Test
	void requestFromAnotherWebsiteIsRefused() {
		listTools(this.client.mutate().defaultHeader(HttpHeaders.ORIGIN, "https://example.com").build())
			.expectStatus()
			.isForbidden();
	}

	@Test
	void toolsSayWhatTheyChange() {
		listTools(this.client).expectStatus().isOk().expectBody().json("""
				{"result":{"tools":[{"name":"stock_search_products","annotations":{
				  "readOnlyHint":true,"destructiveHint":false,"idempotentHint":true,"openWorldHint":false}}]}}
				""");
	}

}
