package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;
import java.util.UUID;

import dev.heyjoe.stockreservation.IntegrationTest;
import dev.heyjoe.stockreservation.TestIssuer;
import dev.heyjoe.stockreservation.security.Roles;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

/** From a new order to a shipped one. Two people at the same moment: {@link OrderConcurrencyTest}. */
class WarehouseTest extends IntegrationTest {

	@Autowired
	private PickingService picking;

	private RestTestClient wendy;

	private RestTestClient walter;

	private RestTestClient supervisor;

	@BeforeEach
	void logIn() {
		this.wendy = clientFor("wendy", Roles.WORKER);
		this.walter = clientFor("walter", Roles.WORKER);
		this.supervisor = clientFor("sam", Roles.SUPERVISOR);
	}

	@Test
	void orderGoesFromTheShelfToTheTruck() {
		UUID order = placed("A-1", "SKU-001:2, LAST-ONE:1");
		UUID task = taskOf(order);
		this.wendy.get()
			.uri("/picking/tasks")
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody()
			.json("""
					{"page":0,"totalPages":1,"totalItems":1,"items":[{"id":"%s","orderId":"%s","externalOrderId":"A-1",
					 "status":"PENDING","isMine":false,
					 "items":[{"sku":"LAST-ONE","name":"Product LAST-ONE","quantity":1},
					  {"sku":"SKU-001","name":"Product SKU-001","quantity":2}]}]}
					""".formatted(task, order))
			.jsonPath("$.items[0].worker")
			.doesNotExist();

		post(this.wendy, "/picking/tasks/{id}/start", task).expectStatus()
			.isOk()
			.expectBody()
			.json("{\"status\":\"IN_PROGRESS\",\"worker\":\"wendy\",\"isMine\":true}");
		post(this.wendy, "/picking/tasks/{id}/complete", task).expectStatus()
			.isOk()
			.expectBody()
			.json("{\"status\":\"COMPLETED\",\"worker\":\"wendy\"}");
		post(this.walter, "/fulfillment/orders/{id}/pack", order).expectStatus().isOk();
		post(this.supervisor, "/fulfillment/orders/{id}/ship", order).expectStatus()
			.isOk()
			.expectBody()
			.json("""
					{"status":"SHIPPED","history":[
					  {"status":"RESERVED","by":"web-shop"}, {"status":"PICKING","by":"wendy"},
					  {"status":"PICKED","by":"wendy"}, {"status":"PACKED","by":"walter"},
					  {"status":"SHIPPED","by":"sam"}]}
					""");

		assertThat(available("SKU-001")).as("deducted once").isEqualTo(3);
		assertThat(available("LAST-ONE")).isZero();
		assertThat(total("SKU-001")).as("two units left the warehouse").isEqualTo(3);
		assertThat(total("LAST-ONE")).isZero();
		assertThat(reservations("SKU-001", "CONSUMED")).isEqualTo(1);
		assertThat(reservations("LAST-ONE", "CONSUMED")).isEqualTo(1);
	}

	@Test
	void repeatingAStepSucceedsWithoutChangingAnything() {
		UUID order = placed("A-1", "SKU-001:2");
		UUID task = taskOf(order);

		for (String step : List.of("start", "complete")) {
			post(this.wendy, "/picking/tasks/{id}/" + step, task).expectStatus().isOk();
			post(this.wendy, "/picking/tasks/{id}/" + step, task).expectStatus().isOk();
		}
		for (String step : List.of("pack", "ship")) {
			post(this.wendy, "/fulfillment/orders/{id}/" + step, order).expectStatus().isOk();
			post(this.wendy, "/fulfillment/orders/{id}/" + step, order).expectStatus().isOk();
		}

		assertThat(orderOf(order).history()).hasSize(5);
		assertThat(available("SKU-001")).isEqualTo(3);
	}

	@Test
	void repeatingAStepStillSucceedsWhenAColleagueHasDoneTheNextOne() {
		UUID order = placed("A-1", "SKU-001:2");
		UUID task = taskOf(order);
		post(this.wendy, "/picking/tasks/{id}/start", task).expectStatus().isOk();
		post(this.wendy, "/picking/tasks/{id}/complete", task).expectStatus().isOk();
		post(this.walter, "/fulfillment/orders/{id}/pack", order).expectStatus().isOk();
		post(this.walter, "/fulfillment/orders/{id}/ship", order).expectStatus().isOk();

		post(this.wendy, "/picking/tasks/{id}/start", task).expectStatus().isOk();
		post(this.wendy, "/picking/tasks/{id}/complete", task).expectStatus().isOk();
		post(this.walter, "/fulfillment/orders/{id}/pack", order).expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.status")
			.isEqualTo("SHIPPED");

		assertThat(orderOf(order).history()).hasSize(5);
	}

	@Test
	void anotherSystemDoesNotSeeTheNamesOfTheStaff() {
		UUID order = placed("A-1", "SKU-001:2");
		post(this.wendy, "/picking/tasks/{id}/start", taskOf(order)).expectStatus().isOk();

		String reply = this.orderSystem.get()
			.uri("/fulfillment/orders/{id}", order)
			.exchange()
			.returnResult(String.class)
			.getResponseBody();

		assertThat(reply).contains("PICKING").doesNotContain("wendy", "\"by\"");
		assertThat(orders(this.orderSystem, "").items().getFirst().history()).extracting(OrderResponse.Change::by)
			.containsOnlyNulls();
	}

	@Test
	void taskBelongsToTheWorkerWhoStartedIt() {
		UUID task = taskOf(placed("A-1", "SKU-001:2"));
		post(this.wendy, "/picking/tasks/{id}/start", task).expectStatus().isOk();

		assertConflict(post(this.walter, "/picking/tasks/{id}/start", task));
		assertConflict(post(this.walter, "/picking/tasks/{id}/complete", task));
		assertConflict(post(this.supervisor, "/picking/tasks/{id}/start", task));

		post(this.supervisor, "/picking/tasks/{id}/complete", task).expectStatus()
			.isOk()
			.expectBody()
			.json("{\"status\":\"COMPLETED\",\"worker\":\"wendy\"}");
	}

	@ParameterizedTest
	@CsvSource({ "RESERVED, pack", "RESERVED, ship", "PICKING, cancel", "PICKING, pack", "PICKED, ship",
			"PICKED, cancel", "PACKED, cancel", "SHIPPED, cancel", "CANCELLED, pack",
			"CANCELLED, ship" })
	void stepsCannotBeSkippedOrTurnedBack(OrderStatus status, String step) {
		UUID order = placed("A-1", "SKU-001:2");
		this.jdbc.update("UPDATE fulfillment_order SET status = ?", status.name());

		assertConflict(post(this.supervisor, "/fulfillment/orders/{id}/" + step, order));

		assertThat(orderOf(order).status()).isEqualTo(status);
		assertThat(orderOf(order).history()).hasSize(1);
		assertThat(reservations("SKU-001", "ACTIVE")).isEqualTo(1);
	}

	@Test
	void taskThatNobodyStartedCannotBeCompleted() {
		UUID task = taskOf(placed("A-1", "SKU-001:2"));

		assertConflict(post(this.wendy, "/picking/tasks/{id}/complete", task));
		assertConflict(post(this.supervisor, "/picking/tasks/{id}/complete", task));
	}

	@Test
	void cancellingAnOrderCancelsItsTask() {
		UUID order = placed("A-1", "SKU-001:2");
		UUID task = taskOf(order);
		post(this.supervisor, "/fulfillment/orders/{id}/cancel", order).expectStatus().isOk();

		assertConflict(post(this.wendy, "/picking/tasks/{id}/start", task));

		assertThat(tasks("PENDING").items()).isEmpty();
		assertThat(tasks("CANCELLED").items()).extracting(TaskResponse::id).containsExactly(task);
		assertThat(orderOf(order).history().getLast().by()).isEqualTo("sam");
		assertThat(available("SKU-001")).isEqualTo(5);
	}

	@Test
	void listsShowTheOldestFirstInPages() {
		for (int i = 1; i <= 5; i++) {
			placed("A-" + i, "SKU-001:1");
		}
		post(this.supervisor, "/fulfillment/orders/{id}/cancel", orders(this.wendy, "?size=1").items().getFirst().id())
			.expectStatus()
			.isOk();

		PageOfOrders second = orders(this.wendy, "?status=RESERVED&size=3&page=1");
		assertThat(second.items()).extracting(OrderResponse::externalOrderId).containsExactly("A-5");
		assertThat(second.items().getFirst().items()).containsExactly(new ItemResponse("SKU-001", "Product SKU-001", 1));
		assertThat(second.totalPages()).isEqualTo(2);
		assertThat(second.totalItems()).isEqualTo(4);
		assertThat(orders(this.wendy, "").items()).extracting(OrderResponse::externalOrderId)
			.containsExactly("A-1", "A-2", "A-3", "A-4", "A-5");
		assertThat(tasks("PENDING&size=2").items()).extracting(TaskResponse::orderId)
			.containsExactlyElementsOf(
					orders(this.wendy, "?status=RESERVED&size=2").items().stream().map(OrderResponse::id).toList());
	}

	@Test
	void newestOrdersCanComeFirst() {
		for (int i = 1; i <= 3; i++) {
			placed("A-" + i, "SKU-001:1");
		}

		assertThat(orders(this.wendy, "?newestFirst=true&size=2").items()).extracting(OrderResponse::externalOrderId)
			.containsExactly("A-3", "A-2");
		assertThat(orders(this.orderSystem, "?newestFirst=true&size=2&page=1").items())
			.extracting(OrderResponse::externalOrderId)
			.containsExactly("A-1");
	}

	/** Two people can have the same name, so the name of the worker is not enough. */
	@Test
	void taskIsOnlyMineForTheWorkerWhoStartedIt() {
		post(this.wendy, "/picking/tasks/{id}/start", taskOf(placed("A-1", "SKU-001:1"))).expectStatus().isOk();
		RestTestClient otherWendy = this.anonymous.mutate()
			.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + TestIssuer.token("other-id",
					(claims) -> claims.claim("roles", List.of(Roles.WORKER)).claim("preferred_username", "wendy")))
			.build();

		assertThat(tasks(this.wendy, "IN_PROGRESS").items()).extracting(TaskResponse::isMine).containsExactly(true);
		assertThat(tasks(otherWendy, "IN_PROGRESS").items()).extracting(TaskResponse::isMine).containsExactly(false);
	}

	@Test
	void anotherSystemOnlySeesItsOwnOrders() {
		placed("A-1", "SKU-001:1");
		RestTestClient otherSystem = clientFor("market-place", Roles.ORDER_SYSTEM);
		placeOrder(otherSystem, "B-1", "SKU-001:1").expectStatus().isCreated();

		otherSystem.head().uri("/fulfillment/orders").exchange().expectStatus().isOk();
		assertThat(orders(otherSystem, "").items()).extracting(OrderResponse::externalOrderId).containsExactly("B-1");
		assertThat(orders(this.wendy, "").items()).hasSize(2);
	}

	@Test
	void systemThatAlsoWorksInTheWarehouseCannotCancelTheOrdersOfOthers() {
		UUID order = placed("A-1", "SKU-001:1");
		RestTestClient both = clientFor("market-place", Roles.ORDER_SYSTEM, Roles.WORKER);

		post(both, "/fulfillment/orders/{id}/cancel", order).expectStatus().isNotFound();

		assertThat(orderOf(order).status()).isEqualTo(OrderStatus.RESERVED);
	}

	@ParameterizedTest
	@CsvSource({ "POST, /fulfillment/orders/{order}/pack, order-system", "POST, /fulfillment/orders/{order}/ship, order-system",
			"GET, /picking/tasks, order-system", "POST, /picking/tasks/{task}/start, order-system",
			"POST, /picking/tasks/{task}/complete, order-system", "POST, /fulfillment/orders/{order}/cancel, warehouse-worker",
			"POST, /fulfillment/orders, warehouse-worker", "POST, /fulfillment/orders, warehouse-supervisor",
			"GET, /fulfillment/orders, customer", "GET, /fulfillment/orders/{order}, customer",
			"POST, /fulfillment/orders/{order}/cancel, customer", "POST, /fulfillment/orders/{order}/pack, customer",
			"POST, /fulfillment/orders/{order}/ship, customer", "GET, /picking/tasks, customer",
			"POST, /picking/tasks/{task}/start, customer", "POST, /picking/tasks/{task}/complete, customer" })
	void requestWithoutTheRightRoleIsRefused(String method, String path, String role) {
		UUID order = placed("A-1", "SKU-001:2");
		String uri = path.replace("{order}", order.toString()).replace("{task}", taskOf(order).toString());

		clientFor("mallory", role).method(HttpMethod.valueOf(method))
			.uri(uri)
			.exchange()
			.expectStatus()
			.isForbidden()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);

		assertThat(orderOf(order).history()).hasSize(1);
	}

	@Test
	void historyShowsTheNameFromTheToken() {
		UUID task = taskOf(placed("A-1", "SKU-001:1"));
		String token = TestIssuer.token("some-id", (claims) -> claims.claim("roles", List.of(Roles.WORKER))
			.claim("preferred_username", "wendy"));

		this.anonymous.post()
			.uri("/picking/tasks/{id}/start", task)
			.headers((headers) -> headers.setBearerAuth(token))
			.exchange()
			.expectBody()
			.jsonPath("$.worker")
			.isEqualTo("wendy");

		assertThat(this.jdbc.queryForMap("SELECT actor, actor_name FROM fulfillment_order_change WHERE sequence = 2"))
			.containsEntry("actor", "some-id")
			.containsEntry("actor_name", "wendy");
	}

	@ParameterizedTest
	@ValueSource(strings = { "/picking/tasks?status=LOST", "/picking/tasks?page=-1", "/picking/tasks?page=2147483647",
			"/picking/tasks?size=0",
			"/picking/tasks?size=101", "/fulfillment/orders?status=LOST", "/fulfillment/orders?size=101",
			"/fulfillment/orders?page=2147483647" })
	void impossibleListIsRejected(String uri) {
		this.wendy.get()
			.uri(uri)
			.exchange()
			.expectStatus()
			.isBadRequest()
			.expectHeader()
			.contentType(MediaType.APPLICATION_PROBLEM_JSON);
	}

	@Test
	void unknownTaskOrOrderIsNotFound() {
		UUID unknown = UUID.randomUUID();
		post(this.wendy, "/picking/tasks/{id}/start", unknown).expectStatus().isNotFound();
		post(this.wendy, "/fulfillment/orders/{id}/pack", unknown).expectStatus().isNotFound();
	}

	/** With its picking task. How Kafka makes the task is covered by {@link OrderEventsTest}. */
	private UUID placed(String externalOrderId, String items) {
		UUID order = placeOrder(this.orderSystem, externalOrderId, items).expectStatus()
			.isCreated()
			.expectBody(OrderResponse.class)
			.returnResult()
			.getResponseBody()
			.id();
		this.picking.createTask(order);
		return order;
	}

	private UUID taskOf(UUID order) {
		return this.jdbc.queryForObject("SELECT id FROM picking_task WHERE order_id = ?", UUID.class, order);
	}

	private OrderResponse orderOf(UUID id) {
		return this.wendy.get()
			.uri("/fulfillment/orders/{id}", id)
			.exchange()
			.expectBody(OrderResponse.class)
			.returnResult()
			.getResponseBody();
	}

	private PageOfOrders orders(RestTestClient client, String query) {
		return client.get()
			.uri("/fulfillment/orders" + query)
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody(PageOfOrders.class)
			.returnResult()
			.getResponseBody();
	}

	private PageOfTasks tasks(String status) {
		return tasks(this.wendy, status);
	}

	private static PageOfTasks tasks(RestTestClient client, String status) {
		return client.get()
			.uri("/picking/tasks?status=" + status)
			.exchange()
			.expectStatus()
			.isOk()
			.expectBody(PageOfTasks.class)
			.returnResult()
			.getResponseBody();
	}

	private static RestTestClient.ResponseSpec post(RestTestClient client, String uri, UUID id) {
		return client.post().uri(uri, id).exchange();
	}

	private static void assertConflict(RestTestClient.ResponseSpec response) {
		response.expectStatus().isEqualTo(409).expectBody().jsonPath("$.title").isEqualTo("Order conflict");
	}

	private record PageOfOrders(List<OrderResponse> items, int page, int totalPages, long totalItems) {
	}

	private record PageOfTasks(List<TaskResponse> items) {
	}

}
