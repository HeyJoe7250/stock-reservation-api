package dev.heyjoe.stockreservation.reservation;

import java.time.Duration;
import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.config.ScheduledTaskHolder;

import static org.assertj.core.api.Assertions.assertThat;

/** Releasing at the same moment is covered by {@link ReservationConcurrencyTest}. */
class ReservationExpiryTest extends IntegrationTest {

	@Autowired
	private ReservationExpiryJob job;

	@AfterEach
	void removeFailure() {
		this.jdbc.execute("DROP FUNCTION IF EXISTS simulate_failure() CASCADE");
	}

	@Test
	void newReservationIsHeldForFifteenMinutes() {
		ReservationResponse reservation = reserve("SKU-001", 2).expectStatus()
			.isCreated()
			.expectBody(ReservationResponse.class)
			.returnResult()
			.getResponseBody();

		assertThat(reservation.expiresAt()).isEqualTo(reservation.createdAt().plus(Duration.ofMinutes(15)));
	}

	@Test
	void onlyDueReservationsGiveTheirStockBack() {
		UUID due = reserved("SKU-001", 2);
		UUID notYet = reserved("SKU-001", 1);
		makeDue(due);

		this.job.expireDueReservations();

		assertThat(available("SKU-001")).isEqualTo(4);
		assertThat(statusOf(due)).isEqualTo("EXPIRED");
		assertThat(statusOf(notYet)).isEqualTo("ACTIVE");
	}

	@Test
	void replyShowsThatItExpiredAndTheListLeavesItOut() {
		UUID id = reserved("SKU-001", 2);
		makeDue(id);
		this.job.expireDueReservations();

		this.client.get()
			.uri("/reservations/{id}", id)
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.status")
			.isEqualTo("EXPIRED")
			.jsonPath("$.expiresAt")
			.isNotEmpty()
			.jsonPath("$.releasedAt")
			.isNotEmpty();
		this.client.get().uri("/reservations").exchange().expectBody().jsonPath("$.length()").isEqualTo(0);
	}

	@Test
	void stockIsGivenBackOnlyOnce() {
		UUID id = reserved("SKU-001", 2);
		reserved("SKU-001", 2);
		makeDue(id);

		this.job.expireDueReservations();
		this.job.expireDueReservations();
		release(id).expectStatus().isNoContent();

		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(statusOf(id)).isEqualTo("EXPIRED");
	}

	@Test
	void repeatedRequestIsToldThatItsTimeIsOverBeforeTheNextCheck() {
		UUID key = UUID.randomUUID();
		reserveWithKey(this.client, key, "SKU-001", 2).expectStatus().isCreated();
		makeDue(this.jdbc.queryForObject("SELECT id FROM reservation", UUID.class));

		for (int i = 0; i < 2; i++) {
			reserveWithKey(this.client, key, "SKU-001", 2).expectStatus()
				.isCreated()
				.expectBody()
				.jsonPath("$.status")
				.isEqualTo("EXPIRED");
		}

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void reservationWithoutExpiryTimeStaysActive() {
		UUID id = reserved("SKU-001", 2);
		this.jdbc.update("UPDATE reservation SET expires_at = NULL");

		this.job.expireDueReservations();

		assertThat(statusOf(id)).isEqualTo("ACTIVE");
	}

	@Test
	void oneFailureDoesNotStopTheOthers() {
		UUID broken = reserved("LAST-ONE", 1);
		UUID healthy = reserved("SKU-001", 2);
		makeDue(broken);
		makeDue(healthy);
		this.jdbc.update("UPDATE reservation SET expires_at = expires_at - interval '1 hour' WHERE id = ?", broken);
		this.jdbc.execute("""
				CREATE FUNCTION simulate_failure() RETURNS trigger LANGUAGE plpgsql
				AS $$ BEGIN RAISE EXCEPTION 'simulated failure'; END $$;
				CREATE TRIGGER simulate_failure BEFORE UPDATE ON inventory FOR EACH ROW
				WHEN (OLD.sku = 'LAST-ONE') EXECUTE FUNCTION simulate_failure()
				""");

		this.job.expireDueReservations();

		assertThat(statusOf(broken)).as("rolled back, so the next check tries again").isEqualTo("ACTIVE");
		assertThat(statusOf(healthy)).isEqualTo("EXPIRED");
		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void theCheckRunsByItself(@Autowired ScheduledTaskHolder scheduler) {
		assertThat(scheduler.getScheduledTasks()).extracting(Object::toString)
			.anyMatch((task) -> task.contains("ReservationExpiryJob.expireDueReservations"));
	}

	private String statusOf(UUID id) {
		return this.jdbc.queryForObject("SELECT status FROM reservation WHERE id = ?", String.class, id);
	}

}
