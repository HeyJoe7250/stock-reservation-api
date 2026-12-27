package dev.heyjoe.stockreservation;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import dev.heyjoe.stockreservation.security.Roles;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Runs the application on a real port against a real PostgreSQL. Tests are not
 * transactional: the application must commit or roll back by itself.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
public abstract class IntegrationTest {

	@Autowired
	protected JdbcTemplate jdbc;

	/** Sends requests as the user "alice". */
	protected RestTestClient client;

	protected RestTestClient anonymous;

	/** Sends requests as another system that may send orders. */
	protected RestTestClient orderSystem;

	/** Tests start these jobs themselves, so they never surprise another test. */
	@DynamicPropertySource
	static void doNotRunJobsInTheBackground(DynamicPropertyRegistry properties) {
		properties.add("reservations.expiry-check-every", () -> "1h");
		properties.add("order-events.send-every", () -> "1h");
	}

	@DynamicPropertySource
	static void trustTestIssuer(DynamicPropertyRegistry properties) {
		properties.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> TestIssuer.URI);
	}

	@BeforeEach
	void resetData(@LocalServerPort int port) {
		this.anonymous = RestTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
		this.client = clientFor("alice");
		this.orderSystem = clientFor("web-shop", Roles.ORDER_SYSTEM);
		this.jdbc.execute("TRUNCATE reservation, inventory, fulfillment_order, fulfillment_order_change, picking_task");
		addProduct("SKU-001", 5);
		addProduct("LAST-ONE", 1);
	}

	@AfterEach
	void stockAndActiveReservationsAddUpToTotal() {
		assertThat(this.jdbc.queryForList("""
				SELECT i.sku
				FROM inventory i LEFT JOIN reservation r ON r.sku = i.sku AND r.status = 'ACTIVE'
				GROUP BY i.sku
				HAVING i.available_quantity + COALESCE(SUM(r.quantity), 0) <> i.total_quantity
				""", String.class)).as("SKUs with inconsistent stock").isEmpty();
	}

	protected void addProduct(String sku, int quantity) {
		this.jdbc.update("""
				INSERT INTO inventory (sku, name, total_quantity, available_quantity) VALUES (?, ?, ?, ?)
				""", sku, "Product " + sku, quantity, quantity);
	}

	protected RestTestClient clientFor(String user, String... roles) {
		String token = TestIssuer.token(user, (claims) -> claims.claim("roles", List.of(roles)));
		return this.anonymous.mutate().defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + token).build();
	}

	/** @param items for example "SKU-001:2, LAST-ONE:1" */
	protected RestTestClient.ResponseSpec placeOrder(RestTestClient client, String externalOrderId, String items) {
		String json = Stream.of(items.split(", "))
			.map((item) -> item.split(":"))
			.map((item) -> "{\"sku\":\"%s\",\"quantity\":%s}".formatted(item[0], item[1]))
			.collect(Collectors.joining(",", "[", "]"));
		return client.post()
			.uri("/fulfillment/orders")
			.contentType(MediaType.APPLICATION_JSON)
			.body("{\"externalOrderId\":\"%s\",\"items\":%s}".formatted(externalOrderId, json))
			.exchange();
	}

	protected RestTestClient.ResponseSpec postReservation(String json) {
		return postReservation(this.client, json);
	}

	protected RestTestClient.ResponseSpec reserveWithKey(RestTestClient client, Object key, String sku, int quantity) {
		return client.post()
			.uri("/reservations")
			.header("Idempotency-Key", key.toString())
			.contentType(MediaType.APPLICATION_JSON)
			.body("{\"sku\":\"%s\",\"quantity\":%d}".formatted(sku, quantity))
			.exchange();
	}

	private RestTestClient.ResponseSpec postReservation(RestTestClient client, String json) {
		return client.post().uri("/reservations").contentType(MediaType.APPLICATION_JSON).body(json).exchange();
	}

	protected RestTestClient.ResponseSpec reserve(String sku, int quantity) {
		return reserve(this.client, sku, quantity);
	}

	protected RestTestClient.ResponseSpec reserve(RestTestClient client, String sku, int quantity) {
		return postReservation(client, "{\"sku\":\"%s\",\"quantity\":%d}".formatted(sku, quantity));
	}

	protected RestTestClient.ResponseSpec release(UUID id) {
		return this.client.delete().uri("/reservations/{id}", id).exchange();
	}

	protected UUID reserved(String sku, int quantity) {
		reserve(sku, quantity).expectStatus().isCreated();
		return this.jdbc.queryForObject("SELECT id FROM reservation ORDER BY created_at DESC LIMIT 1", UUID.class);
	}

	/** Pretends that the time to keep this reservation is over. */
	protected void makeDue(UUID id) {
		this.jdbc.update("UPDATE reservation SET expires_at = now() - interval '1 minute' WHERE id = ?", id);
	}

	protected int available(String sku) {
		return this.jdbc.queryForObject("SELECT available_quantity FROM inventory WHERE sku = ?", Integer.class, sku);
	}

	protected int total(String sku) {
		return this.jdbc.queryForObject("SELECT total_quantity FROM inventory WHERE sku = ?", Integer.class, sku);
	}

	protected int reservations(String sku, String status) {
		return this.jdbc.queryForObject("SELECT count(*) FROM reservation WHERE sku = ? AND status = ?", Integer.class,
				sku, status);
	}

}
