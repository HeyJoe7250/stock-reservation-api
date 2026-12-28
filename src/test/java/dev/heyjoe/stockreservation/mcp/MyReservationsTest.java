package dev.heyjoe.stockreservation.mcp;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class MyReservationsTest extends McpTest {

	private static final String TOOL = "stock_list_my_reservations";

	@Test
	void showsActiveReservationsNewestFirst() {
		UUID first = reserved("SKU-001", 2);
		UUID second = reserved("LAST-ONE", 1);

		callTool(this.client, TOOL, "{}").expectStatus()
			.isOk()
			.expectBody()
			.json("""
					{"result":{"isError":false,"structuredContent":{"items":[
					  {"id":"%s","sku":"LAST-ONE","name":"Product LAST-ONE","quantity":1,"status":"ACTIVE"},
					  {"id":"%s","sku":"SKU-001","name":"Product SKU-001","quantity":2,"status":"ACTIVE"}]}}}
					""".formatted(second, first))
			.jsonPath("$.result.structuredContent.items[0].expiresAt")
			.isNotEmpty();
	}

	@Test
	void reservationThatEndedIsNotShown() {
		release(reserved("SKU-001", 2)).expectStatus().isNoContent();

		callTool(this.client, TOOL, "{}").expectBody()
			.jsonPath("$.result.structuredContent.items")
			.isEqualTo(List.of());
	}

	@Test
	void someoneElsesReservationIsNotShown() {
		reserved("SKU-001", 2);

		callTool(clientFor("bob"), TOOL, "{}").expectBody()
			.jsonPath("$.result.structuredContent.items")
			.isEqualTo(List.of());
	}

}
