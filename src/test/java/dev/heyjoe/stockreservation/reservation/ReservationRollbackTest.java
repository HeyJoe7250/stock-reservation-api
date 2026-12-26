package dev.heyjoe.stockreservation.reservation;

import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Makes PostgreSQL itself reject the second write of each operation. */
class ReservationRollbackTest extends IntegrationTest {

	@AfterEach
	void removeFailure() {
		this.jdbc.execute("DROP FUNCTION IF EXISTS simulate_failure() CASCADE");
	}

	@Test
	void failedReservationInsertRestoresTheDeductedStock() {
		failOn("INSERT", "reservation");

		reserve("SKU-001", 2).expectStatus()
			.isEqualTo(500)
			.expectBody()
			.jsonPath("$.detail")
			.isEqualTo("An unexpected error occurred.");

		assertThat(available("SKU-001")).isEqualTo(5);
		assertThat(reservations("SKU-001", "ACTIVE")).isZero();
	}

	@Test
	void failedStockIncrementKeepsTheReservationActive() {
		UUID id = reserved("SKU-001", 2);
		failOn("UPDATE", "inventory");

		release(id).expectStatus().isEqualTo(500);

		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(reservations("SKU-001", "ACTIVE")).isEqualTo(1);
	}

	private void failOn(String operation, String table) {
		this.jdbc.execute("""
				CREATE FUNCTION simulate_failure() RETURNS trigger LANGUAGE plpgsql
				AS $$ BEGIN RAISE EXCEPTION 'simulated failure'; END $$
				""");
		this.jdbc.execute("CREATE TRIGGER simulate_failure BEFORE %s ON %s EXECUTE FUNCTION simulate_failure()"
			.formatted(operation, table));
	}

}
