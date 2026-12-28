package dev.heyjoe.stockreservation.reservation;

import java.time.Clock;
import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import dev.heyjoe.stockreservation.inventory.InventoryService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

/** Makes each operation fail halfway, in the application or in PostgreSQL itself. */
class ReservationRollbackTest extends IntegrationTest {

	@MockitoSpyBean
	private Clock clock;

	@MockitoSpyBean
	private InventoryService inventory;

	@AfterEach
	void removeFailure() {
		this.jdbc.execute("DROP FUNCTION IF EXISTS simulate_failure() CASCADE");
	}

	@Test
	void applicationFailureRestoresTheDeductedStock() {
		// The service reads the clock after deducting the stock. PostgreSQL sees no error
		// here, so only the application can roll back.
		doThrow(new IllegalStateException("simulated failure")).when(this.clock).instant();

		reserve("SKU-001", 2).expectStatus().isEqualTo(500);

		assertThat(available("SKU-001")).isEqualTo(5);
		assertThat(reservations("SKU-001", "ACTIVE")).isZero();
	}

	/** After the stock is taken, an error would make the customer reserve it again. */
	@Test
	void missingProductNameTakesNoStock() {
		doThrow(new IllegalStateException("simulated failure")).when(this.inventory).names(any());

		reserve("SKU-001", 2).expectStatus().isEqualTo(500);

		assertThat(available("SKU-001")).isEqualTo(5);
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
