package dev.heyjoe.stockreservation.mcp;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class ReleaseReservationTest extends McpTest {

	private static final String TOOL = "stock_release_reservation";

	private static final String QUESTION = "Release 2 x Product SKU-001 (SKU-001)? "
			+ "The units go back into stock and someone else can take them.";

	private UUID id;

	private String arguments;

	@BeforeEach
	void reserveTwoUnits() {
		this.id = reserved("SKU-001", 2);
		this.arguments = argumentsFor(this.id);
	}

	@Test
	void yesPutsTheUnitsBackOnce() {
		String state = expectQuestion(callToolThatAsks(this.client, TOOL, this.arguments), QUESTION);
		assertThat(available("SKU-001")).as("before the answer").isEqualTo(3);

		for (int i = 0; i < 2; i++) {
			expectText(answer(this.client, TOOL, this.arguments, "accept", state))
				.isEqualTo("Reservation %s has ended (RELEASED). 2 x SKU-001 went back into stock.".formatted(this.id));
			assertThat(available("SKU-001")).isEqualTo(5);
		}
	}

	@ParameterizedTest
	@ValueSource(strings = { "decline", "cancel" })
	void withoutAYesTheReservationStays(String action) {
		String state = expectQuestion(callToolThatAsks(this.client, TOOL, this.arguments), QUESTION);

		expectText(answer(this.client, TOOL, this.arguments, action, state)).contains("nothing was changed");

		assertThat(reservations("SKU-001", "ACTIVE")).isEqualTo(1);
	}

	@Test
	void yesToAnotherReservationDoesNotCount() {
		String state = expectQuestion(callToolThatAsks(this.client, TOOL, this.arguments), QUESTION);
		UUID other = reserved("LAST-ONE", 1);

		expectQuestion(answer(this.client, TOOL, argumentsFor(other), "accept", state),
				"Release 1 x Product LAST-ONE (LAST-ONE)? The units go back into stock and someone else can take them.");

		assertThat(reservations("LAST-ONE", "ACTIVE")).isEqualTo(1);
	}

	@Test
	void programThatCannotAskTheUserMayNotUseTheTool() {
		String state = expectQuestion(callToolThatAsks(this.client, TOOL, this.arguments), QUESTION);

		yesWithoutAsking(this.client, TOOL, this.arguments, state).expectBody()
			.jsonPath("$.error.code")
			.isEqualTo(-32021);

		assertThat(reservations("SKU-001", "ACTIVE")).isEqualTo(1);
	}

	@Test
	void someoneElsesReservationLooksUnknown() {
		expectToolError(callToolThatAsks(clientFor("bob"), TOOL, this.arguments)).startsWith("Unknown reservation.");
		expectToolError(callToolThatAsks(this.client, TOOL, argumentsFor(UUID.randomUUID())))
			.startsWith("Unknown reservation.");
	}

	@Test
	void reservationThatEndedNeedsNoQuestion() {
		release(this.id).expectStatus().isNoContent();

		expectToolError(callToolThatAsks(this.client, TOOL, this.arguments)).contains("has ended (RELEASED)");
	}

	@Test
	void idMustBeComplete() {
		expectToolError(callToolThatAsks(this.client, TOOL, "{\"reservationId\":\"1-1-1-1-1\"}"))
			.startsWith("reservationId must be the id of a reservation.");
	}

	private static String argumentsFor(UUID id) {
		return "{\"reservationId\":\"%s\"}".formatted(id);
	}

}
