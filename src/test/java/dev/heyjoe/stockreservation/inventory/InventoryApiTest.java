package dev.heyjoe.stockreservation.inventory;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.Test;

import org.springframework.http.MediaType;

class InventoryApiTest extends IntegrationTest {

	@Test
	void returnsKnownProduct() {
		this.client.get().uri("/inventory/SKU-001").exchange().expectStatus().isOk().expectBody().json("""
				{"sku":"SKU-001","name":"Product SKU-001","availableQuantity":5}
				""");
	}

	@Test
	void unknownSkuIsNotFound() {
		this.client.get()
			.uri("/inventory/NOPE")
			.exchange()
			.expectStatus()
			.isNotFound()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);
	}

	@Test
	void healthIsTheOnlyExposedManagementEndpoint() {
		this.client.get().uri("/actuator/health").exchange().expectStatus().isOk();
		this.client.get().uri("/actuator/env").exchange().expectStatus().isNotFound();
	}

}
