package dev.heyjoe.stockreservation.fulfillment;

import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import dev.heyjoe.stockreservation.security.Roles;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

/** Orders at the same moment are covered by {@link OrderConcurrencyTest}. */
class OrderIntakeTest extends IntegrationTest {

	@AfterEach
	void removeFailure() {
		this.jdbc.execute("DROP FUNCTION IF EXISTS simulate_failure() CASCADE");
	}

	@Test
	void orderReservesAllItsProducts() {
		placeOrder(this.orderSystem, "A-1", "SKU-001:2, LAST-ONE:1").expectStatus()
			.isCreated()
			.expectHeader()
			.valueMatches("Location", "/fulfillment/orders/.+")
			.expectBody()
			.json("""
					{"externalOrderId":"A-1","status":"RESERVED",
					 "items":[{"sku":"LAST-ONE","quantity":1},{"sku":"SKU-001","quantity":2}],
					 "history":[{"status":"RESERVED","by":"web-shop"}]}
					""")
			.jsonPath("$.createdAt")
			.isNotEmpty()
			.jsonPath("$.history[0].at")
			.isNotEmpty();

		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(available("LAST-ONE")).isZero();
	}

	@Test
	void orderIsRefusedAsAWholeWhenOneProductIsShort() {
		placeOrder(this.orderSystem, "A-1", "LAST-ONE:1, SKU-001:6").expectStatus()
			.isEqualTo(409)
			.expectBody()
			.json("""
					{"title":"Insufficient stock","detail":"Not enough stock of SKU-001 for the requested quantity."}
					""");

		assertNothingWasStored();
		placeOrder(this.orderSystem, "A-1", "LAST-ONE:1, SKU-001:5").expectStatus().isCreated();
	}

	@Test
	void orderIsRefusedAsAWholeWhenOneProductIsUnknown() {
		placeOrder(this.orderSystem, "A-1", "SKU-001:1, UNKNOWN:1").expectStatus()
			.isNotFound()
			.expectBody()
			.jsonPath("$.detail")
			.isEqualTo("Unknown SKU UNKNOWN.");

		assertNothingWasStored();
	}

	@Test
	void failureHalfwayStoresNothing() {
		this.jdbc.execute("""
				CREATE FUNCTION simulate_failure() RETURNS trigger LANGUAGE plpgsql
				AS $$ BEGIN RAISE EXCEPTION 'simulated failure'; END $$;
				CREATE TRIGGER simulate_failure BEFORE INSERT ON reservation FOR EACH ROW
				WHEN (NEW.sku = 'SKU-001') EXECUTE FUNCTION simulate_failure()
				""");

		placeOrder(this.orderSystem, "A-1", "LAST-ONE:1, SKU-001:1").expectStatus().isEqualTo(500);

		assertNothingWasStored();
	}

	@Test
	void sameOrderSentAgainReturnsTheFirstOne() {
		OrderResponse first = created(placeOrder(this.orderSystem, "A-1", "SKU-001:2, LAST-ONE:1"));

		OrderResponse second = body(
				placeOrder(this.orderSystem, "A-1", "LAST-ONE:1, SKU-001:2").expectStatus().isOk());

		assertThat(second).isEqualTo(first);
		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@ParameterizedTest
	@ValueSource(strings = { "SKU-001:1", "LAST-ONE:1", "SKU-001:2, LAST-ONE:1" })
	void sameNumberWithOtherItemsIsRefused(String otherItems) {
		OrderResponse first = created(placeOrder(this.orderSystem, "A-1", "SKU-001:2"));

		placeOrder(this.orderSystem, "A-1", otherItems).expectStatus()
			.isEqualTo(409)
			.expectBody()
			.jsonPath("$.title")
			.isEqualTo("Order conflict");

		assertThat(body(get(this.orderSystem, first.id()))).isEqualTo(first);
		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(available("LAST-ONE")).isEqualTo(1);
	}

	@Test
	void systemsHaveTheirOwnOrdersEvenWithTheSameNumber() {
		RestTestClient otherSystem = clientFor("market-place", Roles.ORDER_SYSTEM);
		OrderResponse first = created(placeOrder(this.orderSystem, "A-1", "SKU-001:1"));
		OrderResponse second = created(placeOrder(otherSystem, "A-1", "SKU-001:2"));

		assertThat(second.id()).isNotEqualTo(first.id());
		get(otherSystem, first.id()).expectStatus().isNotFound();
		cancel(otherSystem, first.id()).expectStatus().isNotFound();
		assertThat(available("SKU-001")).isEqualTo(2);
	}

	@Test
	void cancellingReturnsAllStockOnce() {
		UUID id = created(placeOrder(this.orderSystem, "A-1", "SKU-001:2, LAST-ONE:1")).id();
		placeOrder(this.orderSystem, "A-2", "SKU-001:2").expectStatus().isCreated();

		cancel(this.orderSystem, id).expectStatus()
			.isOk()
			.expectBody()
			.json("""
					{"status":"CANCELLED",
					 "history":[{"status":"RESERVED","by":"web-shop"},{"status":"CANCELLED","by":"web-shop"}]}
					""");
		OrderResponse again = body(cancel(this.orderSystem, id).expectStatus().isOk());

		assertThat(again.history()).hasSize(2);
		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(available("LAST-ONE")).isEqualTo(1);
	}

	@Test
	void sendingACancelledOrderAgainDoesNotReserveAgain() {
		UUID id = created(placeOrder(this.orderSystem, "A-1", "SKU-001:2")).id();
		cancel(this.orderSystem, id).expectStatus().isOk();

		OrderResponse again = body(placeOrder(this.orderSystem, "A-1", "SKU-001:2").expectStatus().isOk());

		assertThat(again.status()).isEqualTo(OrderStatus.CANCELLED);
		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void reservationOfAnOrderCannotBeSeenOrReleasedOnItsOwn() {
		placeOrder(this.orderSystem, "A-1", "SKU-001:2").expectStatus().isCreated();
		UUID reservation = this.jdbc.queryForObject("SELECT id FROM reservation", UUID.class);

		this.orderSystem.get().uri("/reservations/{id}", reservation).exchange().expectStatus().isNotFound();
		this.orderSystem.delete().uri("/reservations/{id}", reservation).exchange().expectStatus().isNotFound();
		this.orderSystem.get().uri("/reservations").exchange().expectBody().jsonPath("$.length()").isEqualTo(0);

		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@Test
	void userWithoutTheRoleCannotUseOrders() {
		UUID id = created(placeOrder(this.orderSystem, "A-1", "SKU-001:2")).id();

		placeOrder(this.client, "A-2", "SKU-001:1").expectStatus()
			.isForbidden()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON)
			.expectBody()
			.json("""
					{"status":403,"title":"Forbidden","detail":"You do not have the role for this."}
					""");
		get(this.client, id).expectStatus().isForbidden();
		cancel(this.client, id).expectStatus().isForbidden();

		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@ParameterizedTest
	@ValueSource(strings = { "{}", "{\"externalOrderId\":\"A-1\"}", "{\"externalOrderId\":\"A-1\",\"items\":[]}",
			"{\"externalOrderId\":\"A-1\",\"items\":[null]}",
			"{\"externalOrderId\":\"\",\"items\":[{\"sku\":\"SKU-001\",\"quantity\":1}]}",
			"{\"externalOrderId\":\"A 1\",\"items\":[{\"sku\":\"SKU-001\",\"quantity\":1}]}",
			"{\"items\":[{\"sku\":\"SKU-001\",\"quantity\":1}]}",
			"{\"externalOrderId\":\"A-1\",\"items\":[{\"sku\":\"SKU-001\",\"quantity\":0}]}",
			"{\"externalOrderId\":\"A-1\",\"items\":[{\"sku\":\"SKU-001\",\"quantity\":1},{\"sku\":\"SKU-001\",\"quantity\":2}]}" })
	void invalidOrderIsRejected(String json) {
		this.orderSystem.post()
			.uri("/fulfillment/orders")
			.contentType(MediaType.APPLICATION_JSON)
			.body(json)
			.exchange()
			.expectStatus()
			.isBadRequest()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);

		assertNothingWasStored();
	}

	private void assertNothingWasStored() {
		assertThat(this.jdbc.queryForObject("""
				SELECT (SELECT count(*) FROM fulfillment_order) + (SELECT count(*) FROM fulfillment_order_change)
				     + (SELECT count(*) FROM reservation)
				""", Integer.class)).as("orders, changes and reservations").isZero();
		assertThat(available("SKU-001")).isEqualTo(5);
		assertThat(available("LAST-ONE")).isEqualTo(1);
	}

	private static RestTestClient.ResponseSpec get(RestTestClient client, UUID id) {
		return client.get().uri("/fulfillment/orders/{id}", id).exchange();
	}

	private static RestTestClient.ResponseSpec cancel(RestTestClient client, UUID id) {
		return client.post().uri("/fulfillment/orders/{id}/cancel", id).exchange();
	}

	private static OrderResponse created(RestTestClient.ResponseSpec response) {
		return body(response.expectStatus().isCreated());
	}

	private static OrderResponse body(RestTestClient.ResponseSpec response) {
		return response.expectBody(OrderResponse.class).returnResult().getResponseBody();
	}

}
