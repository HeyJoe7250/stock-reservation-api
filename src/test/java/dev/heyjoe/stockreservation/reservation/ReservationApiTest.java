package dev.heyjoe.stockreservation.reservation;

import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;

class ReservationApiTest extends IntegrationTest {

	@Test
	void reservingDeductsStockAndReturnsTheReservation() {
		var result = reserve("SKU-001", 2).expectStatus()
			.isCreated()
			.expectBody(ReservationResponse.class)
			.returnResult();

		ReservationResponse created = result.getResponseBody();
		assertThat(created.sku()).isEqualTo("SKU-001");
		assertThat(created.quantity()).isEqualTo(2);
		assertThat(created.status()).isEqualTo(ReservationStatus.ACTIVE);
		assertThat(available("SKU-001")).isEqualTo(3);

		ReservationResponse fetched = this.client.get()
			.uri(result.getResponseHeaders().getLocation().getPath())
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody(ReservationResponse.class)
			.returnResult()
			.getResponseBody();
		assertThat(fetched).as("including the exact creation time").isEqualTo(created);
	}

	/** Reads the raw JSON, because a renamed field would break the UI and other clients. */
	@Test
	void replyKeepsItsFieldNames() {
		UUID id = reserved("SKU-001", 2);

		this.client.get()
			.uri("/reservations/{id}", id)
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.id")
			.isEqualTo(id.toString())
			.jsonPath("$.sku")
			.isEqualTo("SKU-001")
			.jsonPath("$.quantity")
			.isEqualTo(2)
			.jsonPath("$.status")
			.isEqualTo("ACTIVE")
			.jsonPath("$.createdAt")
			.exists();
	}

	@ParameterizedTest
	@ValueSource(strings = { "{\"sku\":\"SKU-001\",\"quantity\":0}", "{\"sku\":\"SKU-001\",\"quantity\":-1}",
			"{\"sku\":\"SKU-001\"}", "{\"sku\":\"SKU-001\",\"quantity\":null}", "{\"quantity\":1}",
			"{\"sku\":\"\",\"quantity\":1}", "{\"sku\":\"SKU\\u0000\",\"quantity\":1}",
			"{\"sku\":\"SKU-001\",\"quantity\":1.5}", "{\"sku\":\"SKU-001\",\"quantity\":\"2\"}",
			"{\"sku\":\"SKU-001\",\"quantity\":3000000000}", "{not json", "" })
	void invalidRequestIsRejected(String body) {
		postReservation(body).expectStatus()
			.isBadRequest()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);

		assertThat(available("SKU-001")).isEqualTo(5);
		assertThat(reservations("SKU-001", "ACTIVE")).isZero();
	}

	/** The strict check of quantities only knows JSON. */
	@Test
	void onlyJsonIsAccepted() {
		this.client.post()
			.uri("/reservations")
			.contentType(MediaType.APPLICATION_YAML)
			.body("sku: SKU-001\nquantity: 2.5\n")
			.exchange()
			.expectStatus()
			.isEqualTo(415);

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void validationErrorsNameTheField() {
		reserve("SKU-001", 0).expectStatus()
			.isBadRequest()
			.expectBody()
			.jsonPath("$.errors[0].field")
			.isEqualTo("quantity");
	}

	@Test
	void unknownSkuIsNotFound() {
		reserve("NOPE", 1).expectStatus().isNotFound();
	}

	@Test
	void reservingMoreThanAvailableChangesNothing() {
		reserve("SKU-001", 6).expectStatus()
			.isEqualTo(409)
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);

		assertThat(available("SKU-001")).isEqualTo(5);
		assertThat(reservations("SKU-001", "ACTIVE")).isZero();
	}

	@Test
	void repeatedReleaseRestoresStockOnce() {
		UUID id = reserved("SKU-001", 2);
		reserved("SKU-001", 2);

		release(id).expectStatus().isNoContent();
		assertThat(available("SKU-001")).isEqualTo(3);

		release(id).expectStatus().isNoContent();
		assertThat(available("SKU-001")).isEqualTo(3);

		this.client.get()
			.uri("/reservations/{id}", id)
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.status")
			.isEqualTo("RELEASED")
			.jsonPath("$.releasedAt")
			.isNotEmpty();
	}

	@Test
	void unknownReservationIsNotFound() {
		release(UUID.randomUUID()).expectStatus().isNotFound();
		this.client.get().uri("/reservations/{id}", UUID.randomUUID()).exchange().expectStatus().isNotFound();
	}

	@Test
	void malformedReservationIdIsRejected() {
		this.client.delete().uri("/reservations/not-a-uuid").exchange().expectStatus().isBadRequest();
	}

}
