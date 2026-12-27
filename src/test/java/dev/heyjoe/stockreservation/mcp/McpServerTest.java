package dev.heyjoe.stockreservation.mcp;

import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import dev.heyjoe.stockreservation.TestIssuer;
import dev.heyjoe.stockreservation.security.Roles;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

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
		listTools(clientFor("sam", Roles.SUPERVISOR)).expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.result.tools.length()")
			.isEqualTo(7)
			.jsonPath("$.result.tools[?(@.annotations.readOnlyHint == true && @.annotations.destructiveHint == false)].name")
			.value(List.class, (names) -> assertThat(names).hasSize(5))
			.jsonPath("$.result.tools[?(@.annotations.readOnlyHint == false && @.annotations.destructiveHint == false)].name")
			.isEqualTo("stock_reserve_product")
			.jsonPath("$.result.tools[?(@.annotations.destructiveHint == true)].name")
			.isEqualTo("stock_release_reservation");
	}

	@Test
	void everyRoleSeesOnlyItsOwnTools() {
		List<String> forEveryone = List.of("stock_list_my_reservations", "stock_release_reservation",
				"stock_reserve_product", "stock_search_products");
		List<String> forOrders = List.of("stock_get_order", "stock_list_my_reservations", "stock_list_orders",
				"stock_release_reservation", "stock_reserve_product", "stock_search_products");
		List<String> forTheWarehouse = List.of("stock_get_order", "stock_list_my_reservations", "stock_list_orders",
				"stock_list_picking_tasks", "stock_release_reservation", "stock_reserve_product",
				"stock_search_products");

		assertThat(toolsOf(this.client)).isEqualTo(forEveryone);
		assertThat(toolsOf(this.orderSystem)).isEqualTo(forOrders);
		assertThat(toolsOf(clientFor("wendy", Roles.WORKER))).isEqualTo(forTheWarehouse);
		assertThat(toolsOf(clientFor("sam", Roles.SUPERVISOR))).isEqualTo(forTheWarehouse);
	}

	/** Otherwise a cache between the assistant and the server can mix up the users. */
	@Test
	void listOfToolsMayNotBeSharedBetweenUsers() {
		listTools(this.client).expectBody().jsonPath("$.result.cacheScope").isEqualTo("private");
	}

	@ParameterizedTest
	@ValueSource(strings = { "stock_list_orders", "stock_get_order", "stock_list_picking_tasks" })
	void hiddenToolCannotBeCalledEither(String tool) {
		String answer = callTool(this.client, tool, "{}").returnResult(String.class).getResponseBody();
		String answerForNoTool = callTool(this.client, "no_such_tool", "{}").returnResult(String.class)
			.getResponseBody();

		assertThat(answer).contains("Unknown tool").isEqualTo(answerForNoTool.replace("no_such_tool", tool));
	}

	private List<String> toolsOf(RestTestClient client) {
		AtomicReference<List<String>> names = new AtomicReference<>();
		listTools(client).expectBody()
			.jsonPath("$.result.tools[*].name")
			.value(new ParameterizedTypeReference<List<String>>() {
			}, names::set);
		return names.get();
	}

}
