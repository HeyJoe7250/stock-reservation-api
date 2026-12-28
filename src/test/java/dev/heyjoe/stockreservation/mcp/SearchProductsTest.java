package dev.heyjoe.stockreservation.mcp;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.test.web.servlet.client.RestTestClient;

class SearchProductsTest extends McpTest {

	@Test
	void showsWhatIsAvailable() {
		reserved("SKU-001", 2);

		search("{\"text\":\"SKU-001\"}").expectStatus().isOk().expectBody().json("""
				{"result":{"isError":false,"structuredContent":{"items":[
				  {"sku":"SKU-001","name":"Product SKU-001","totalQuantity":5,"availableQuantity":3}],
				  "page":0,"totalPages":1,"totalItems":1}}}
				""");
	}

	@ParameterizedTest
	@CsvSource({ "chair, CH-1", "CHAIR, CH-1", "ch-, CH-1", "'  chair ', CH-1", "50%, HALF", "a_b, UNDER",
			"chair office, CH-1", "'CHAIR, office', CH-1", "ch-1 chair, CH-1" })
	void findsPartOfTheNameOrSku(String text, String sku) {
		addProduct("CH-1", "Office chair");
		addProduct("HALF", "Desk 50% bigger");
		addProduct("UNDER", "Cable a_b");
		addProduct("OTHER", "Cable axb 500");

		search("{\"text\":\"%s\"}".formatted(text)).expectBody()
			.jsonPath("$.result.structuredContent.items[*].sku")
			.isEqualTo(List.of(sku));
	}

	@Test
	void withoutArgumentsGivesTheFirstTwentyProducts() {
		addTwentyTwoProducts();

		search("{}").expectBody()
			.jsonPath("$.result.structuredContent.items.length()")
			.isEqualTo(20)
			.jsonPath("$.result.structuredContent.totalPages")
			.isEqualTo(2)
			.jsonPath("$.result.structuredContent.totalItems")
			.isEqualTo(24);
	}

	@Test
	void nextPageContinuesTheList() {
		addTwentyTwoProducts();

		search("{\"page\":2,\"size\":10}").expectBody()
			.jsonPath("$.result.structuredContent.items[*].sku")
			.isEqualTo(List.of("P-29", "P-30", "P-31", "SKU-001"));
	}

	@Test
	void unknownProductIsAnEmptyListAndNoError() {
		search("{\"text\":\"nothing like this\"}").expectBody().json("""
				{"result":{"isError":false,"structuredContent":{"items":[],"totalItems":0}}}
				""");
	}

	@ParameterizedTest
	@CsvSource({ "size, 0, size must be from 1 to 100.", "size, 101, size must be from 1 to 100.",
			"size, 2.5, integer expected", "page, -1, page must be from 0 to 1000000.",
			"page, 1000001, page must be from 0 to 1000000." })
	void wrongArgumentTellsTheAssistantWhatToCorrect(String argument, String value, String message) {
		expectToolError(search("{\"%s\":%s}".formatted(argument, value))).contains(message);
	}

	@Test
	void tooLongTextIsRefused() {
		expectToolError(search("{\"text\":\"%s\"}".formatted("a".repeat(101))))
			.contains("text may have at most 100 characters.");
	}

	@Test
	void unknownArgumentIsRefusedInsteadOfIgnored() {
		expectToolError(search("{\"query\":\"chair\"}")).contains("query");
	}

	@ParameterizedTest
	@ValueSource(strings = { "{\"size\":1}", "{\"size\":100}", "{\"page\":1000000}" })
	void valuesAtTheLimitAreAccepted(String arguments) {
		search(arguments).expectBody().jsonPath("$.result.isError").isEqualTo(false);
	}

	@Test
	void internalMessagesStayInside() {
		this.jdbc.execute("ALTER TABLE inventory RENAME TO hidden_table");
		try {
			expectToolError(search("{}")).contains("An unexpected error occurred.")
				.doesNotContainIgnoringCase("inventory")
				.doesNotContainIgnoringCase("SQL");
		}
		finally {
			this.jdbc.execute("ALTER TABLE hidden_table RENAME TO inventory");
		}
	}

	private RestTestClient.ResponseSpec search(String arguments) {
		return callTool(this.client, "stock_search_products", arguments);
	}

	/** Together with the two products of every test, this makes 24. */
	private void addTwentyTwoProducts() {
		for (int i = 10; i < 32; i++) {
			addProduct("P-" + i, 1);
		}
	}

	private void addProduct(String sku, String name) {
		addProduct(sku, 1);
		this.jdbc.update("UPDATE inventory SET name = ? WHERE sku = ?", name, sku);
	}

}
