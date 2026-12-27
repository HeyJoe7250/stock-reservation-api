package dev.heyjoe.stockreservation.reservation;

import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;

import dev.heyjoe.stockreservation.ConcurrencyTest;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;

class ReservationConcurrencyTest extends ConcurrencyTest {

	@Autowired
	private ReservationService service;

	@Autowired
	private PlatformTransactionManager transactionManager;

	@Test
	void onlyOneOfTwoCustomersGetsTheLastUnit() throws Exception {
		List<Integer> statuses = race("SELECT 1 FROM inventory WHERE sku = ? FOR UPDATE", "LAST-ONE",
				() -> status(reserve(clientFor("alice"), "LAST-ONE", 1)),
				() -> status(reserve(clientFor("bob"), "LAST-ONE", 1)));

		assertThat(statuses).containsExactlyInAnyOrder(201, 409);
		assertThat(available("LAST-ONE")).isZero();
		assertThat(reservations("LAST-ONE", "ACTIVE")).isEqualTo(1);
	}

	/** The second request waits for the first, so it finds that reservation instead of empty stock. */
	@Test
	void theSameRequestSentTwiceAtOnceReservesTheLastUnitOnce() throws Exception {
		UUID key = UUID.randomUUID();
		Callable<ReservationResponse> request = () -> reserveWithKey(this.client, key, "LAST-ONE", 1).expectStatus()
			.isCreated()
			.expectBody(ReservationResponse.class)
			.returnResult()
			.getResponseBody();

		List<ReservationResponse> replies = race("SELECT 1 FROM inventory WHERE sku = ? FOR UPDATE", "LAST-ONE",
				request, request);

		assertThat(replies.get(0)).isEqualTo(replies.get(1));
		assertThat(available("LAST-ONE")).isZero();
		assertThat(reservations("LAST-ONE", "ACTIVE")).isEqualTo(1);
	}

	/**
	 * Demonstrates the bug the service avoids, and proves that the race above detects it.
	 */
	@Test
	void naiveReadThenWriteSellsTheLastUnitTwice() throws Exception {
		TransactionTemplate transaction = new TransactionTemplate(this.transactionManager);
		Callable<Boolean> customer = () -> transaction.execute((status) -> naiveReserve("LAST-ONE", 1));

		List<Boolean> reserved = race("SELECT 1 FROM inventory WHERE sku = ? FOR UPDATE", "LAST-ONE", customer, customer);

		assertThat(reserved).containsExactly(true, true);
		assertThat(available("LAST-ONE")).isZero();
		assertThat(reservations("LAST-ONE", "ACTIVE")).as("two customers own the only unit").isEqualTo(2);

		// Leave consistent data behind for the invariant check that follows every test.
		this.jdbc.update("DELETE FROM reservation");
		this.jdbc.update("UPDATE inventory SET available_quantity = total_quantity");
	}

	@Test
	void simultaneousReleasesRestoreStockOnce() throws Exception {
		UUID id = reserved("SKU-001", 2);
		reserved("SKU-001", 2);
		Callable<Integer> customer = () -> status(release(id));

		List<Integer> statuses = race("SELECT 1 FROM reservation WHERE id = ? FOR UPDATE", id, customer, customer);

		assertThat(statuses).containsExactly(204, 204);
		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(reservations("SKU-001", "RELEASED")).isEqualTo(1);
	}

	@Test
	void releasingAtTheMomentOfExpiryRestoresStockOnce() throws Exception {
		UUID id = reserved("SKU-001", 2);
		reserved("SKU-001", 2);

		race("SELECT 1 FROM reservation WHERE id = ? FOR UPDATE", id, () -> status(release(id)), () -> {
			this.service.expire(id);
			return 204;
		});

		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(reservations("SKU-001", "ACTIVE")).isEqualTo(1);
	}

	@Test
	void fiftyCustomersCannotReserveMoreThanTenUnits() throws Exception {
		addProduct("POPULAR", 10);

		List<Integer> statuses = together(50, () -> status(reserve("POPULAR", 1)));

		assertThat(Collections.frequency(statuses, 201)).isEqualTo(10);
		assertThat(Collections.frequency(statuses, 409)).isEqualTo(40);
		assertThat(available("POPULAR")).isZero();
	}

	@Test
	void mixedReservesAndReleasesReturnAllStock() throws Exception {
		addProduct("BUSY", 10);

		together(30, () -> {
			var response = reserve("BUSY", 1).returnResult(String.class);
			assertThat(response.getStatus().value()).isIn(201, 409);
			if (response.getStatus().value() == 201) {
				String location = response.getResponseHeaders().getLocation().getPath();
				this.client.delete().uri(location).exchange().expectStatus().isNoContent();
			}
			return null;
		});

		assertThat(available("BUSY")).isEqualTo(10);
		assertThat(reservations("BUSY", "ACTIVE")).isZero();
		assertThat(reservations("BUSY", "RELEASED")).isPositive();
	}

	private boolean naiveReserve(String sku, int quantity) {
		int available = available(sku);
		if (available < quantity) {
			return false;
		}
		this.jdbc.update("UPDATE inventory SET available_quantity = ? WHERE sku = ?", available - quantity, sku);
		this.jdbc.update("""
				INSERT INTO reservation (id, owner_subject, sku, quantity, status, created_at)
				VALUES (gen_random_uuid(), 'naive', ?, ?, 'ACTIVE', now())
				""", sku, quantity);
		return true;
	}

}
