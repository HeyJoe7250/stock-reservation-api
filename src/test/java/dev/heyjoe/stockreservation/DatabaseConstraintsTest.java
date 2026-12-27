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
			reservation_quantity_positive          | UPDATE reservation SET quantity = 0
			reservation_status_matches_released_at | UPDATE reservation SET status = 'RELEASED'
			reservation_status_matches_released_at | UPDATE reservation SET status = 'EXPIRED'
			""", quoteCharacter = '"')
	void impossibleDataIsRejected(String constraint, String sql) {
		reserved("SKU-001", 2);

		assertThatExceptionOfType(DataIntegrityViolationException.class).isThrownBy(() -> this.jdbc.update(sql))
			.withMessageContaining(constraint);
	}

}
