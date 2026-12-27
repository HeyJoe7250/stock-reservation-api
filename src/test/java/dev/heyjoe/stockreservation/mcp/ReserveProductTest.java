package dev.heyjoe.stockreservation.mcp;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

class ReserveProductTest extends McpTest {

	private static final String TOOL = "stock_reserve_product";

	private static final String TWO_UNITS = "{\"sku\":\"SKU-001\",\"quantity\":2}";

	private static final String QUESTION = "Reserve 2 x Product SKU-001 (SKU-001)? The units are kept for 15 minutes.";

	private String state;

	@BeforeEach
	void askForTwoUnits() {
		this.state = expectQuestion(callToolThatAsks(this.client, TOOL, TWO_UNITS), QUESTION);
	}

	@Test
	void nothingIsReservedBeforeTheAnswer() {
		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void yesReservesTheUnitsForTheUser() {
		expectText(answer(this.client, TOOL, TWO_UNITS, "accept", this.state)).startsWith("Reserved 2 x SKU-001 until ")
			.contains(this.jdbc.queryForObject("SELECT id::text FROM reservation WHERE owner_subject = 'alice'",
					String.class));

		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@ParameterizedTest
	@ValueSource(strings = { "decline", "cancel" })
	void withoutAYesNothingIsReserved(String action) {
		expectText(answer(this.client, TOOL, TWO_UNITS, action, this.state))
			.isEqualTo("The user did not agree, so nothing was changed.");

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void sameYesTwiceReservesOnce() {
		String first = answer(this.client, TOOL, TWO_UNITS, "accept", this.state).returnResult(String.class)
			.getResponseBody();
		String second = answer(this.client, TOOL, TWO_UNITS, "accept", this.state).returnResult(String.class)
			.getResponseBody();

		assertThat(second).contains("Reserved 2 x SKU-001").isEqualTo(first);
		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@Test
	void sameYesAfterTheReleaseSaysThatItEnded() {
		answer(this.client, TOOL, TWO_UNITS, "accept", this.state).expectStatus().isOk();
		release(this.jdbc.queryForObject("SELECT id FROM reservation", UUID.class)).expectStatus()
			.isNoContent();

		expectText(answer(this.client, TOOL, TWO_UNITS, "accept", this.state)).contains("has ended (RELEASED)");

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void yesToAnotherQuantityDoesNotCount() {
		expectQuestion(answer(this.client, TOOL, "{\"sku\":\"SKU-001\",\"quantity\":5}", "accept", this.state),
				"Reserve 5 x Product SKU-001 (SKU-001)? The units are kept for 15 minutes.");

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void yesToAnotherProductDoesNotCount() {
		addProduct("OTHER", 5);

		expectQuestion(answer(this.client, TOOL, "{\"sku\":\"OTHER\",\"quantity\":2}", "accept", this.state),
				"Reserve 2 x Product OTHER (OTHER)? The units are kept for 15 minutes.");

		assertThat(available("OTHER")).isEqualTo(5);
	}

	@Test
	void yesBeforeTheQuestionDoesNotCount() {
		expectQuestion(callToolThatAsks(this.client, TOOL, TWO_UNITS,
				"\"inputResponses\":{\"confirm\":{\"action\":\"accept\",\"content\":{}}},"), QUESTION);

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void answerThatIsNeitherYesNorNoIsRefused() {
		expectRefused(answer(this.client, TOOL, TWO_UNITS, "maybe", this.state), -32602);
	}

	@Test
	void yesOfAnotherUserDoesNotCount() {
		expectQuestion(answer(clientFor("bob"), TOOL, TWO_UNITS, "accept", this.state), QUESTION);

		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void changedStateIsRefused() {
		String changed = ((this.state.charAt(0) == 'A') ? "B" : "A") + this.state.substring(1);

		expectRefused(answer(this.client, TOOL, TWO_UNITS, "accept", changed), -32602);
	}

	@Test
	void programThatCannotAskTheUserMayNotUseTheTool() {
		expectRefused(yesWithoutAsking(this.client, TOOL, TWO_UNITS, this.state), -32021);
	}

	@Test
	void unitsTakenDuringTheQuestionAreNotReservedAgain() {
		reserve(clientFor("bob"), "SKU-001", 4).expectStatus().isCreated();

		expectToolError(answer(this.client, TOOL, TWO_UNITS, "accept", this.state))
			.startsWith("Not enough stock of SKU-001 for the requested quantity.");

		assertThat(available("SKU-001")).isEqualTo(1);
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', textBlock = """
			{"sku":"SKU-001","quantity":6}  | Only 5 units of SKU-001 are available.
			{"sku":"SKU-001","quantity":0}  | quantity must be 1 or more.
			{"sku":"SKU-001","quantity":-1} | quantity must be 1 or more.
			{"sku":"NO-SUCH","quantity":1}  | Unknown SKU.
			""")
	void impossibleRequestGetsAnErrorInsteadOfAQuestion(String arguments, String message) {
		expectToolError(callToolThatAsks(this.client, TOOL, arguments)).startsWith(message);
	}

	@ParameterizedTest
	@ValueSource(strings = { "{}", "{\"sku\":\"SKU-001\"}", "{\"sku\":\"SKU-001\",\"quantity\":1.5}",
			"{\"sku\":\"SKU-001\",\"quantity\":\"two\"}", "{\"sku\":\"SKU-001\",\"quantity\":3000000000}" })
	void wrongArgumentsGetAnErrorInsteadOfAQuestion(String arguments) {
		expectToolError(callToolThatAsks(this.client, TOOL, arguments)).isNotBlank();
	}

	private void expectRefused(RestTestClient.ResponseSpec response, int code) {
		response.expectBody().jsonPath("$.error.code").isEqualTo(code).jsonPath("$.result").doesNotExist();
		assertThat(this.jdbc.queryForList("SELECT id FROM reservation")).isEqualTo(List.of());
	}

}
