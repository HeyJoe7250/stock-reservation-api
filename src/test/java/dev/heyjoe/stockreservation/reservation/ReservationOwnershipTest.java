package dev.heyjoe.stockreservation.reservation;

import java.util.Map;
import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;

class ReservationOwnershipTest extends IntegrationTest {

	@Test
	void anotherUserCannotReadOrReleaseAReservation() {
		UUID id = reserved("SKU-001", 2);
		Map<String, Object> before = this.jdbc.queryForMap("SELECT * FROM reservation");

		for (HttpMethod method : new HttpMethod[] { HttpMethod.GET, HttpMethod.DELETE }) {
			assertThat(responseToBob(method, id)).as("looks the same as a reservation that does not exist")
				.isEqualTo(responseToBob(method, UUID.randomUUID()));
		}

		assertThat(this.jdbc.queryForMap("SELECT * FROM reservation")).isEqualTo(before);
		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@Test
	void listShowsOnlyMyActiveReservationsNewestFirst() {
		UUID first = reserved("SKU-001", 1);
		release(reserved("SKU-001", 1)).expectStatus().isNoContent();
		UUID last = reserved("SKU-001", 2);
		reserve(clientFor("bob"), "LAST-ONE", 1).expectStatus().isCreated();

		this.client.get()
			.uri("/reservations")
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.length()")
			.isEqualTo(2)
			.jsonPath("$[0].id")
			.isEqualTo(last.toString())
			.jsonPath("$[1].id")
			.isEqualTo(first.toString());
	}

	@Test
	void ownerCanStillReleaseAfterAnotherUserTried() {
		UUID id = reserved("SKU-001", 2);
		clientFor("bob").delete().uri("/reservations/{id}", id).exchange().expectStatus().isNotFound();

		release(id).expectStatus().isNoContent();

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void releasedReservationStaysPrivate() {
		UUID id = reserved("SKU-001", 2);
		release(id).expectStatus().isNoContent();

		clientFor("bob").get().uri("/reservations/{id}", id).exchange().expectStatus().isNotFound();
		clientFor("bob").delete().uri("/reservations/{id}", id).exchange().expectStatus().isNotFound();
	}

	@Test
	void ownerComesFromTheTokenAndNotFromTheRequest() {
		clientFor("bob").post()
			.uri("/reservations")
			.contentType(MediaType.APPLICATION_JSON)
			.body("{\"sku\":\"SKU-001\",\"quantity\":1,\"owner\":\"alice\",\"ownerSubject\":\"alice\"}")
			.exchange()
			.expectStatus()
			.isCreated();

		assertThat(this.jdbc.queryForObject("SELECT owner_subject FROM reservation", String.class)).isEqualTo("bob");
	}

	private String responseToBob(HttpMethod method, UUID id) {
		var result = clientFor("bob").method(method)
			.uri("/reservations/{id}", id)
			.exchange()
			.expectStatus()
			.isNotFound()
			.returnResult(String.class);
		return result.getResponseBody().replace(id.toString(), "<id>");
	}

}
