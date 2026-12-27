package dev.heyjoe.stockreservation.mcp;

import java.util.List;
import java.util.UUID;

import dev.heyjoe.stockreservation.security.Roles;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.test.web.servlet.client.RestTestClient;

class OrderToolsTest extends McpTest {

	private RestTestClient wendy;

	@BeforeEach
	void logIn() {
		this.wendy = clientFor("wendy", Roles.WORKER);
	}

	@Test
	void withoutArgumentsGivesAllOrdersOldestFirst() {
		placed(this.orderSystem, "A-1", "SKU-001:2");
		cancel(placed(this.orderSystem, "A-2", "SKU-001:1"));
		placed(this.orderSystem, "A-3", "LAST-ONE:1");

		listOrders(this.wendy, "{}").expectBody().json("""
				{"result":{"isError":false,"structuredContent":{"page":0,"totalPages":1,"totalItems":3,"items":[
				  {"externalOrderId":"A-1","status":"RESERVED","items":[{"sku":"SKU-001","quantity":2}]},
				  {"externalOrderId":"A-2","status":"CANCELLED"},
				  {"externalOrderId":"A-3","status":"RESERVED"}]}}}
				""");
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = { "{\"status\":\"CANCELLED\"} | A-2", "{\"externalOrderId\":\"A-1\"} | A-1",
			"{\"externalOrderId\":\"  A-1 \"} | A-1", "{\"page\":1,\"size\":1} | A-2" })
	void argumentsNarrowTheList(String arguments, String expected) {
		placed(this.orderSystem, "A-1", "SKU-001:2");
		cancel(placed(this.orderSystem, "A-2", "SKU-001:1"));

		assertOrders(this.wendy, arguments, expected);
	}

	@ParameterizedTest
	@ValueSource(strings = { "{\"externalOrderId\":\"A-\"}", "{\"externalOrderId\":\"A-1\",\"status\":\"SHIPPED\"}" })
	void noMatchIsAnEmptyListAndNoError(String arguments) {
		placed(this.orderSystem, "A-1", "SKU-001:2");

		assertOrders(this.wendy, arguments);
	}

	@Test
	void emptyOrderNumberGivesAllOrders() {
		placed(this.orderSystem, "A-1", "SKU-001:2");

		assertOrders(this.wendy, "{\"externalOrderId\":\" \"}", "A-1");
	}

	@Test
	void twoSystemsCanUseTheSameNumber() {
		RestTestClient otherShop = clientFor("other-shop", Roles.ORDER_SYSTEM);
		placed(this.orderSystem, "A-1", "SKU-001:2");
		placed(otherShop, "A-1", "LAST-ONE:1");

		assertOrders(this.wendy, "{\"externalOrderId\":\"A-1\"}", "A-1", "A-1");
		listOrders(otherShop, "{\"externalOrderId\":\"A-1\"}").expectBody()
			.jsonPath("$.result.structuredContent.items[*].items[*].sku")
			.isEqualTo(List.of("LAST-ONE"));
	}

	@Test
	void unknownStepTellsTheAssistantWhichOnesExist() {
		expectToolError(listOrders(this.wendy, "{\"status\":\"DELIVERED\"}")).contains("status", "SHIPPED");
	}

	@Test
	void orderShowsItsProductsAndHistory() {
		UUID order = placed(this.orderSystem, "A-1", "SKU-001:2, LAST-ONE:1");

		getOrder(this.wendy, order).expectBody().json("""
				{"result":{"isError":false,"structuredContent":{"id":"%s","externalOrderId":"A-1","status":"RESERVED",
				  "items":[{"sku":"LAST-ONE","quantity":1},{"sku":"SKU-001","quantity":2}],
				  "history":[{"status":"RESERVED","by":"web-shop"}]}}}
				""".formatted(order));
	}

	@Test
	void anotherSystemSeesItsOrderWithoutNames() {
		UUID order = placed(this.orderSystem, "A-1", "SKU-001:2");

		getOrder(this.orderSystem, order).expectBody()
			.jsonPath("$.result.structuredContent.history[0].status")
			.isEqualTo("RESERVED")
			.jsonPath("$.result.structuredContent.history[0].by")
			.doesNotExist();
	}

	@Test
	void orderOfAnotherSystemLooksLikeOneThatDoesNotExist() {
		RestTestClient otherShop = clientFor("other-shop", Roles.ORDER_SYSTEM);
		UUID order = placed(this.orderSystem, "A-1", "SKU-001:2");

		expectToolError(getOrder(otherShop, order)).contains("Unknown order.");
		expectToolError(getOrder(otherShop, UUID.randomUUID())).contains("Unknown order.");
		assertOrders(otherShop, "{}");
	}

	@ParameterizedTest
	@ValueSource(strings = { "{}", "{\"orderId\":null}", "{\"orderId\":\"A-1\"}", "{\"orderId\":\"1-1-1-1-1\"}" })
	void wrongIdTellsTheAssistantWhatToCorrect(String arguments) {
		expectToolError(callTool(this.wendy, "stock_get_order", arguments)).contains("orderId")
			.doesNotContain("java");
	}

	@Test
	void pickingTasksAreTheOnesNobodyStarted() {
		UUID order = placed(this.orderSystem, "A-1", "SKU-001:2");
		UUID started = placed(this.orderSystem, "A-2", "SKU-001:1");
		addTask(order);
		start(addTask(started));

		callTool(this.wendy, "stock_list_picking_tasks", "{}").expectBody().json("""
				{"result":{"isError":false,"structuredContent":{"totalItems":1,"items":[
				  {"orderId":"%s","status":"PENDING","items":[{"sku":"SKU-001","quantity":2}]}]}}}
				""".formatted(order));
		callTool(this.wendy, "stock_list_picking_tasks", "{\"status\":\"IN_PROGRESS\"}").expectBody().json("""
				{"result":{"isError":false,"structuredContent":{"totalItems":1,"items":[
				  {"orderId":"%s","status":"IN_PROGRESS","worker":"wendy"}]}}}
				""".formatted(started));
	}

	@Test
	void wrongPageSizeIsExplained() {
		expectToolError(listOrders(this.wendy, "{\"size\":101}")).contains("size must be from 1 to 100.");
		expectToolError(callTool(this.wendy, "stock_list_picking_tasks", "{\"size\":101}"))
			.contains("size must be from 1 to 100.");
	}

	private RestTestClient.ResponseSpec listOrders(RestTestClient client, String arguments) {
		return callTool(client, "stock_list_orders", arguments);
	}

	private RestTestClient.ResponseSpec getOrder(RestTestClient client, UUID id) {
		return callTool(client, "stock_get_order", "{\"orderId\":\"%s\"}".formatted(id));
	}

	private void assertOrders(RestTestClient client, String arguments, String... numbers) {
		listOrders(client, arguments).expectBody()
			.jsonPath("$.result.structuredContent.items[*].externalOrderId")
			.isEqualTo(List.of(numbers));
	}

	private UUID placed(RestTestClient system, String number, String items) {
		placeOrder(system, number, items).expectStatus().isCreated();
		return this.jdbc.queryForObject("SELECT id FROM fulfillment_order ORDER BY created_at DESC LIMIT 1",
				UUID.class);
	}

	private void cancel(UUID order) {
		this.orderSystem.post().uri("/fulfillment/orders/{id}/cancel", order).exchange().expectStatus().isOk();
	}

	/** Without Kafka, which has its own tests. */
	private UUID addTask(UUID order) {
		UUID task = UUID.randomUUID();
		this.jdbc.update("INSERT INTO picking_task (id, order_id, created_at) VALUES (?, ?, now())", task, order);
		return task;
	}

	private void start(UUID task) {
		this.wendy.post().uri("/picking/tasks/{id}/start", task).exchange().expectStatus().isOk();
	}

}
