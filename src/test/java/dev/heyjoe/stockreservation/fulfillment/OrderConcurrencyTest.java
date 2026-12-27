package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.atomic.AtomicInteger;

import dev.heyjoe.stockreservation.ConcurrencyTest;
import org.junit.jupiter.api.Test;

import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

class OrderConcurrencyTest extends ConcurrencyTest {

	private static final String LOCK_PRODUCT = "SELECT 1 FROM inventory WHERE sku = ? FOR UPDATE";

	@Test
	void sameOrderSentTwiceAtOnceIsStoredOnce() throws Exception {
		Callable<RestTestClient.ResponseSpec> system = () -> placeOrder(this.orderSystem, "A-1", "LAST-ONE:1");

		List<RestTestClient.ResponseSpec> replies = race(LOCK_PRODUCT, "LAST-ONE", system, system);

		assertThat(replies).extracting(ConcurrencyTest::status).containsExactlyInAnyOrder(201, 200);
		assertThat(this.jdbc.queryForObject("SELECT count(*) FROM fulfillment_order", Integer.class)).isEqualTo(1);
		assertThat(available("LAST-ONE")).isZero();
	}

	@Test
	void onlyOneOfTwoOrdersGetsTheLastUnitAndTheOtherReservesNothing() throws Exception {
		List<Integer> statuses = race(LOCK_PRODUCT, "LAST-ONE",
				() -> status(placeOrder(this.orderSystem, "A-1", "LAST-ONE:1, SKU-001:2")),
				() -> status(placeOrder(this.orderSystem, "A-2", "LAST-ONE:1, SKU-001:2")));

		assertThat(statuses).containsExactlyInAnyOrder(201, 409);
		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@Test
	void cancellingTwiceAtOnceReturnsTheStockOnce() throws Exception {
		placeOrder(this.orderSystem, "A-1", "SKU-001:2").expectStatus().isCreated();
		placeOrder(this.orderSystem, "A-2", "SKU-001:2").expectStatus().isCreated();
		UUID id = this.jdbc.queryForObject("SELECT id FROM fulfillment_order WHERE external_order_id = 'A-1'",
				UUID.class);
		Callable<Integer> system = () -> status(cancel(id));

		List<Integer> statuses = race("SELECT 1 FROM fulfillment_order WHERE id = ? FOR UPDATE", id, system, system);

		assertThat(statuses).containsExactly(200, 200);
		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@Test
	void orderSentAgainWhileItIsCancelledIsNeverHalfCancelled() throws Exception {
		placeOrder(this.orderSystem, "A-1", "SKU-001:2").expectStatus().isCreated();
		UUID id = this.jdbc.queryForObject("SELECT id FROM fulfillment_order", UUID.class);

		List<OrderResponse> replies = race("SELECT 1 FROM fulfillment_order WHERE id = ? FOR UPDATE", id,
				() -> body(placeOrder(this.orderSystem, "A-1", "SKU-001:2")), () -> body(cancel(id)));

		assertThat(replies).allSatisfy(
				(order) -> assertThat(order.history().getLast().status()).isEqualTo(order.status()));
	}

	/** Without a fixed sequence of locks, orders with the same products block each other forever. */
	@Test
	void ordersWithTheSameProductsInAnotherSequenceNeverBlockEachOther() throws Exception {
		addProduct("a-lower", 1000);
		addProduct("B-upper", 1000);
		AtomicInteger number = new AtomicInteger();

		List<Integer> statuses = together(40, () -> {
			int i = number.incrementAndGet();
			String items = (i % 2 == 0) ? "a-lower:1, B-upper:1" : "B-upper:1, a-lower:1";
			OrderResponse order = body(placeOrder(this.orderSystem, "A-" + i, items).expectStatus().isCreated());
			return status(cancel(order.id()));
		});

		assertThat(statuses).containsOnly(200);
		assertThat(available("a-lower")).isEqualTo(1000);
		assertThat(available("B-upper")).isEqualTo(1000);
	}

	private static OrderResponse body(RestTestClient.ResponseSpec response) {
		return response.expectBody(OrderResponse.class).returnResult().getResponseBody();
	}

	private RestTestClient.ResponseSpec cancel(UUID id) {
		return this.orderSystem.post().uri("/fulfillment/orders/{id}/cancel", id).exchange();
	}

}
