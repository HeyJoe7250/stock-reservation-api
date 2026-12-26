package dev.heyjoe.stockreservation.reservation;

import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

/** Requests at the same moment are covered by {@link ReservationConcurrencyTest}. */
class IdempotencyKeyTest extends IntegrationTest {

	private final UUID key = UUID.randomUUID();

	@Test
	void repeatedRequestReturnsTheFirstReservation() {
		ReservationResponse first = created(reserveWithKey(this.client, this.key, "SKU-001", 2));
		ReservationResponse second = created(reserveWithKey(this.client, this.key, "SKU-001", 2));

		assertThat(second).isEqualTo(first);
		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@Test
	void requestsWithoutKeyOrWithAnotherKeyReserveAgain() {
		reserveWithKey(this.client, this.key, "SKU-001", 1).expectStatus().isCreated();
		reserveWithKey(this.client, UUID.randomUUID(), "SKU-001", 1).expectStatus().isCreated();
		reserve("SKU-001", 1).expectStatus().isCreated();
		reserve("SKU-001", 1).expectStatus().isCreated();

		assertThat(available("SKU-001")).isEqualTo(1);
	}

	@Test
	void repeatedRequestDoesNotReserveAgainAfterRelease() {
		ReservationResponse first = created(reserveWithKey(this.client, this.key, "SKU-001", 2));
		release(first.id()).expectStatus().isNoContent();

		ReservationResponse second = created(reserveWithKey(this.client, this.key, "SKU-001", 2));

		assertThat(second.id()).isEqualTo(first.id());
		assertThat(second.status()).isEqualTo(ReservationStatus.RELEASED);
		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void sameKeyForAnotherReservationIsRejected() {
		reserveWithKey(this.client, this.key, "SKU-001", 2).expectStatus().isCreated();

		assertKeyReused(reserveWithKey(this.client, this.key, "SKU-001", 1));
		assertKeyReused(reserveWithKey(this.client, this.key, "LAST-ONE", 2));

		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(available("LAST-ONE")).isEqualTo(1);
	}

	@Test
	void keysOfDifferentUsersAreIndependent() {
		ReservationResponse alices = created(reserveWithKey(this.client, this.key, "SKU-001", 2));
		ReservationResponse bobs = created(reserveWithKey(clientFor("bob"), this.key, "SKU-001", 2));

		assertThat(bobs.id()).isNotEqualTo(alices.id());
		assertThat(available("SKU-001")).isEqualTo(1);
	}

	@Test
	void refusedRequestCanBeRepeatedWhenThereIsStockAgain() {
		UUID last = reserved("LAST-ONE", 1);
		reserveWithKey(this.client, this.key, "LAST-ONE", 1).expectStatus().isEqualTo(409);
		release(last).expectStatus().isNoContent();

		reserveWithKey(this.client, this.key, "LAST-ONE", 1).expectStatus().isCreated();
		assertThat(available("LAST-ONE")).isZero();
	}

	@ParameterizedTest
	@ValueSource(strings = { "not-a-uuid", "", "1-1-1-1-1", "20261226-1-1-1-1000000000001" })
	void malformedKeyIsRejected(String malformedKey) {
		reserveWithKey(this.client, malformedKey, "SKU-001", 1).expectStatus()
			.isBadRequest()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	private static ReservationResponse created(RestTestClient.ResponseSpec response) {
		return response.expectStatus()
			.isCreated()
			.expectBody(ReservationResponse.class)
			.returnResult()
			.getResponseBody();
	}

	private static void assertKeyReused(RestTestClient.ResponseSpec response) {
		response.expectStatus().isEqualTo(422).expectHeader().contentType(MediaType.APPLICATION_PROBLEM_JSON);
	}

}
