package dev.heyjoe.stockreservation;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import org.springframework.dao.DataIntegrityViolationException;

import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

/** The last line of defence if stock is ever changed without going through the service. */
class DatabaseConstraintsTest extends IntegrationTest {

	@ParameterizedTest
	@CsvSource(delimiter = '|', textBlock = """
			inventory_available_not_negative       | UPDATE inventory SET available_quantity = -1
			inventory_available_within_total       | UPDATE inventory SET available_quantity = total_quantity + 1
			reservation_active_has_owner           | UPDATE reservation SET owner_subject = NULL
			reservation_active_has_owner           | UPDATE reservation SET owner_subject = 'alice' WHERE owner_subject IS NULL
			reservation_of_order_never_expires     | UPDATE reservation SET expires_at = now() WHERE order_id IS NOT NULL
			reservation_status_matches_released_at | UPDATE reservation SET status = 'CONSUMED' WHERE order_id IS NULL
			picking_task_worker_has_name           | UPDATE picking_task SET worker = 'alice'
			fulfillment_order_status_known         | UPDATE fulfillment_order SET status = 'LOST'
			reservation_quantity_positive          | UPDATE reservation SET quantity = 0
			reservation_status_matches_released_at | UPDATE reservation SET status = 'RELEASED'
			reservation_status_matches_released_at | UPDATE reservation SET status = 'EXPIRED'
			""", quoteCharacter = '"')
	void impossibleDataIsRejected(String constraint, String sql) {
		reserved("SKU-001", 2);
		placeOrder(this.orderSystem, "A-1", "SKU-001:1").expectStatus().isCreated();
		this.jdbc.update("""
				INSERT INTO picking_task (id, order_id, created_at)
				SELECT gen_random_uuid(), id, now() FROM fulfillment_order
				""");

		assertThatExceptionOfType(DataIntegrityViolationException.class).isThrownBy(() -> this.jdbc.update(sql))
			.withMessageContaining(constraint);
	}

}
