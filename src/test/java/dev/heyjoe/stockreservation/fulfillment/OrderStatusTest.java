package dev.heyjoe.stockreservation.fulfillment;

import java.util.Arrays;
import java.util.Set;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

import static org.assertj.core.api.Assertions.assertThat;

class OrderStatusTest {

	@ParameterizedTest
	@CsvSource(delimiter = '|', textBlock = """
			RESERVED  | PICKING, CANCELLED
			PICKING   | PICKED
			PICKED    | PACKED
			PACKED    | SHIPPED
			SHIPPED   |
			CANCELLED |
			""", quoteCharacter = '"')
	void onlyTheseStepsAreAllowed(OrderStatus status, String next) {
		Set<String> expected = (next != null) ? Set.of(next.split(", ")) : Set.of();

		assertThat(Arrays.stream(OrderStatus.values()).filter(status::canBecome)).extracting(Enum::name)
			.containsExactlyInAnyOrderElementsOf(expected);
	}

	@ParameterizedTest
	@EnumSource
	void everyOrderStatusHasATaskStatus(OrderStatus status) {
		assertThat(TaskStatus.of(status).orderStatuses()).contains(status);
	}

}
