package dev.heyjoe.stockreservation.inventory;

import java.util.List;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.http.MediaType;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.client.RestTestClient;

class InventoryApiTest extends IntegrationTest {

	@Test
	void returnsKnownProduct() {
		this.client.get().uri("/inventory/SKU-001").exchange().expectStatus().isOk().expectBody().json("""
				{"sku":"SKU-001","name":"Product SKU-001","totalQuantity":5,"availableQuantity":5,"lowStock":false}
				""", JsonCompareMode.STRICT);
	}

	@Test
	void listsProductsInSkuOrder() {
		reserve("SKU-001", 2).expectStatus().isCreated();

		this.client.get().uri("/inventory").exchange().expectStatus().isOk().expectBody().json("""
				{"items":[
				  {"sku":"LAST-ONE","name":"Product LAST-ONE","totalQuantity":1,"availableQuantity":1,"lowStock":true},
				  {"sku":"SKU-001","name":"Product SKU-001","totalQuantity":5,"availableQuantity":3,"lowStock":false}],
				 "page":0,"totalPages":1,"totalItems":2}
				""", JsonCompareMode.STRICT);
	}

	@Test
	void givesOnePageAtATime() {
		addProduct("A", 1);

		expectSkus("/inventory?size=2", "A", "LAST-ONE").jsonPath("$.totalPages").isEqualTo(2);
		expectSkus("/inventory?size=2&page=1", "SKU-001").jsonPath("$.totalItems").isEqualTo(3);
	}

	@Test
	void findsProductsWithAllWords() {
		addProduct("A", 1);
		this.jdbc.update("UPDATE inventory SET name = 'Coffee mug, blue' WHERE sku = 'A'");

		expectSkus("/inventory?search=blue mug", "A");
		expectSkus("/inventory?search=blue product");
	}

	@ParameterizedTest
	@ValueSource(strings = { "mug\0", "blue\u00a0mug", "mug\u3000", "\u0130stanbul", "o'clock", "100%", "\\" })
	void findsProductsWithUnusualCharacters(String text) {
		addProduct("A", 1);
		this.jdbc.update("UPDATE inventory SET name = ? WHERE sku = 'A'", "\u0130stanbul mug, blue, 7 o'clock, 100% \\");

		expectSkus(this.client.get().uri("/inventory?search={text}", text), "A");
	}

	@Test
	void lowStockIsOneOrTwoUnits() {
		addProduct("NONE", 0);
		addProduct("THREE", 3);
		addProduct("TWO", 2);

		expectSkus("/inventory?lowStock=true", "LAST-ONE", "TWO");
		expectSkus("/inventory?lowStock=true&search=two", "TWO");
	}

	@ParameterizedTest
	@ValueSource(strings = { "page=-1", "page=1000001", "size=0", "size=101", "lowStock=maybe" })
	void wrongParameterIsABadRequest(String query) {
		this.client.get().uri("/inventory?" + query).exchange().expectStatus().isBadRequest();
	}

	@Test
	void tooLongSearchIsABadRequest() {
		this.client.get().uri("/inventory?search=" + "a".repeat(100)).exchange().expectStatus().isOk();
		this.client.get().uri("/inventory?search=" + "a".repeat(101)).exchange().expectStatus().isBadRequest();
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

	private RestTestClient.BodyContentSpec expectSkus(String uri, String... skus) {
		return expectSkus(this.client.get().uri(uri), skus);
	}

	private static RestTestClient.BodyContentSpec expectSkus(RestTestClient.RequestHeadersSpec<?> request,
			String... skus) {
		return request.exchange()
			.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.items[*].sku")
			.isEqualTo(List.of(skus));
	}

}
