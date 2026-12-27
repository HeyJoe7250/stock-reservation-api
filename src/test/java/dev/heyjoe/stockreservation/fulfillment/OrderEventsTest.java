package dev.heyjoe.stockreservation.fulfillment;

import java.sql.Connection;
import java.sql.Statement;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.UUID;

import javax.sql.DataSource;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.serialization.StringSerializer;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.testcontainers.kafka.KafkaContainer;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ApplicationContext;
import org.springframework.kafka.config.KafkaListenerEndpointRegistry;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.backoff.BackOffExecution;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;
import static org.assertj.core.api.Assertions.tuple;

/** From a saved order to its picking task, through a real Kafka. */
@ExtendWith(OutputCaptureExtension.class)
class OrderEventsTest extends IntegrationTest {

	private static final Duration TIMEOUT = Duration.ofSeconds(30);

	@Autowired
	private OrderEventSender sender;

	@Autowired
	private PickingService picking;

	@Autowired
	private FulfillmentService fulfillment;

	@Autowired
	private KafkaTemplate<String, String> kafka;

	@Autowired
	private ConsumerFactory<String, String> consumers;

	@Autowired
	private KafkaContainer broker;

	@Autowired
	private DataSource dataSource;

	@Autowired
	private JsonMapper json;

	@AfterEach
	void removeFailure() {
		this.jdbc.execute("DROP FUNCTION IF EXISTS simulate_failure() CASCADE; DROP SEQUENCE IF EXISTS failures");
	}

	@Test
	void newOrderGetsAPickingTaskByItself() {
		UUID order = placed("A-1");

		this.sender.sendNewEvents();

		awaitTasks(order);
		assertThat(unsent()).isZero();
	}

	@Test
	void everyStepIsAnEventInTheRightSequence() {
		UUID order = placed("A-1");
		Actor sam = new Actor("sam", "sam", Set.of("ROLE_warehouse-supervisor"));
		this.picking.createTask(order);
		UUID task = this.jdbc.queryForObject("SELECT id FROM picking_task", UUID.class);
		this.picking.start(task, sam);
		this.picking.complete(task, sam);
		this.fulfillment.pack(order, sam);
		this.fulfillment.ship(order, sam);

		this.sender.sendNewEvents();

		List<String> events = received(OrderEvent.TOPIC, order.toString(), 5);
		assertThat(events).map((text) -> this.json.readValue(text, OrderEvent.class))
			.extracting(OrderEvent::type, OrderEvent::sequence)
			.containsExactly(tuple("OrderReserved", 1), tuple("OrderPickingStarted", 2), tuple("OrderPicked", 3),
					tuple("OrderPacked", 4), tuple("OrderShipped", 5));
		assertThat(events).allSatisfy((text) -> assertThat(text).contains("\"version\":1").doesNotContain("sam"));
	}

	@Test
	void sameEventTwiceCreatesOneTask() {
		UUID order = placed("A-1");
		this.sender.sendNewEvents();
		awaitTasks(order);

		// As if the service stopped after Kafka had confirmed, but before that was saved.
		this.jdbc.update("UPDATE fulfillment_order_change SET published_at = NULL");
		this.sender.sendNewEvents();

		assertThat(received(OrderEvent.TOPIC, order.toString(), 2)).hasSize(2);
		awaitEverythingIsHandled();
		awaitTasks(order);
	}

	@Test
	void ordersAreAcceptedWhileKafkaIsDown() {
		this.broker.getDockerClient().pauseContainerCmd(this.broker.getContainerId()).exec();
		UUID order;
		try {
			order = placed("A-1");
			this.sender.sendNewEvents();
			assertThat(unsent()).as("still waiting").isEqualTo(1);
		}
		finally {
			this.broker.getDockerClient().unpauseContainerCmd(this.broker.getContainerId()).exec();
		}

		Awaitility.await().atMost(TIMEOUT).until(() -> {
			this.sender.sendNewEvents();
			return unsent() == 0;
		});
		awaitTasks(order);
	}

	/** Spring creates topics at startup only, which fails if Kafka is down at that moment. */
	@Test
	void topicsAreCreatedAsConfiguredIfTheyAreStillMissing(@Autowired ApplicationContext context,
			@Autowired TransactionTemplate transaction) throws Exception {
		try (KafkaContainer empty = new KafkaContainer(this.broker.getDockerImageName())) {
			empty.start();
			Map<String, Object> address = Map.of("bootstrap.servers", empty.getBootstrapServers());
			KafkaAdmin topics = new KafkaAdmin(address);
			topics.setApplicationContext(context);
			DefaultKafkaProducerFactory<String, String> producers = new DefaultKafkaProducerFactory<>(address,
					new StringSerializer(), new StringSerializer());
			placed("A-1");

			new OrderEventSender(this.jdbc, transaction, new KafkaTemplate<>(producers), topics, this.json).sendNewEvents();

			producers.destroy();
			assertThat(unsent()).isZero();
			assertThat(topics.describeTopics(OrderEvent.TOPIC, OrderEvent.DEAD_LETTER_TOPIC).values())
				.extracting((topic) -> topic.partitions().size())
				.containsExactly(3, 3);
		}
	}

	/** Otherwise the whole service would not start, for example while the Kafka container is gone. */
	@Test
	void anUnknownKafkaAddressDoesNotStopTheListenerFromBeingCreated() {
		Properties unknownAddress = new Properties();
		unknownAddress.put("bootstrap.servers", "kafka.invalid:9092");

		assertThatCode(() -> this.consumers.createConsumer("test", "", "", unknownAddress).close())
			.doesNotThrowAnyException();
	}

	@ParameterizedTest
	@ValueSource(strings = { "${KAFKA_BOOTSTRAP_SERVERS}", "", "kafka", "kafka:" })
	void missingOrIncompleteKafkaAddressStopsTheStart(String address) {
		assertThatIllegalStateException().isThrownBy(() -> new KafkaConfiguration(() -> List.of(address)))
			.withMessageContaining("KAFKA_BOOTSTRAP_SERVERS");
	}

	/** Without this setting, one refused login would stop the listener until a restart. */
	@Test
	void listenerTriesAgainWhenKafkaRefusesTheLogin(@Autowired KafkaListenerEndpointRegistry listeners) {
		assertThat(listeners.getListenerContainers()).isNotEmpty()
			.allSatisfy((listener) -> assertThat(listener.getContainerProperties().getAuthExceptionRetryInterval())
				.isNotNull());
	}

	@Test
	void listenerTriesAgainWhenTheDatabaseFails() {
		this.jdbc.execute("""
				CREATE FUNCTION simulate_failure() RETURNS trigger LANGUAGE plpgsql
				AS $$ BEGIN PERFORM nextval('failures'); RAISE EXCEPTION 'simulated failure'; END $$;
				CREATE SEQUENCE failures;
				CREATE TRIGGER simulate_failure BEFORE INSERT ON picking_task FOR EACH ROW
				EXECUTE FUNCTION simulate_failure()
				""");
		UUID order = placed("A-1");
		this.sender.sendNewEvents();
		Awaitility.await()
			.atMost(TIMEOUT)
			.until(() -> this.jdbc.queryForObject("SELECT is_called FROM failures", Boolean.class));

		removeFailure();

		awaitTasks(order);
	}

	@Test
	void listenerGivesUpAfterTenMinutesButNeverWhileTheDatabaseIsDown() {
		Duration oneDay = Duration.ofDays(1);

		assertThat(timeSpentRetrying(new IllegalStateException(), oneDay)).isBetween(Duration.ofMinutes(9),
				Duration.ofMinutes(11));
		assertThat(timeSpentRetrying(new CannotCreateTransactionException("no connection"), oneDay))
			.isGreaterThanOrEqualTo(oneDay);
	}

	@ParameterizedTest
	@ValueSource(strings = { "not json", "null", "{}",
			"{\"type\":\"OrderReserved\",\"version\":2,\"orderId\":\"%s\",\"sequence\":1}",
			"{\"type\":\"OrderReserved\",\"version\":1,\"sequence\":1}",
			"{\"type\":\"OrderReserved\",\"version\":1,\"orderId\":\"%s\",\"sequence\":1}" })
	void eventThatCannotBeHandledIsSetAsideAndDoesNotBlockTheNext(String event, CapturedOutput log) {
		UUID order = placed("A-1");
		String text = event.replace("%s", UUID.randomUUID().toString());

		// With the same key, so both are in the same partition and the bad one is first.
		this.kafka.send(OrderEvent.TOPIC, order.toString(), text).join();
		this.sender.sendNewEvents();

		awaitTasks(order);
		assertThat(received(OrderEvent.DEAD_LETTER_TOPIC, order.toString(), 1)).containsExactly(text);
		assertThat(log).contains("Could not handle the event of order " + order);
	}

	@Test
	void taskThatWasCreatedLateKeepsTheTurnOfItsOrder() {
		UUID first = placed("A-1");
		UUID second = placed("A-2");

		this.picking.createTask(second);
		this.picking.createTask(first);

		assertThat(this.picking.list(TaskStatus.PENDING, 0, 20)).extracting((found) -> found.task().getOrder().getId())
			.containsExactly(first, second);
	}

	/** Otherwise it would block every later event, if someone gives the topic more partitions. */
	@Test
	void eventIsSetAsideEvenIfTheDeadLetterTopicHasFewerPartitions(@Autowired DefaultErrorHandler errors,
			@Autowired KafkaListenerEndpointRegistry listeners) {
		String key = UUID.randomUUID().toString();
		ConsumerRecord<?, ?> bad = new ConsumerRecord<>(OrderEvent.TOPIC, 7, 0, key, "not json");
		try (Consumer<String, String> consumer = this.consumers.createConsumer("test-" + key, "")) {
			errors.handleRemaining(new InvalidOrderEventException("bad", null), List.of(bad), consumer,
					listeners.getListenerContainers().iterator().next());
		}

		assertThat(received(OrderEvent.DEAD_LETTER_TOPIC, key, 1)).containsExactly("not json");
	}

	@Test
	void lateEventOfACancelledOrderCreatesNoTask() {
		UUID order = placed("A-1");
		this.orderSystem.post().uri("/fulfillment/orders/{id}/cancel", order).exchange().expectStatus().isOk();

		this.sender.sendNewEvents();

		assertThat(received(OrderEvent.TOPIC, order.toString(), 2)).hasSize(2);
		awaitEverythingIsHandled();
		assertThat(this.jdbc.queryForObject("SELECT count(*) FROM picking_task", Integer.class)).isZero();
	}

	@Test
	void refusedOrderSendsNothing() {
		placeOrder(this.orderSystem, "A-1", "LAST-ONE:1, SKU-001:6").expectStatus().isEqualTo(409);

		assertThat(unsent()).isZero();
	}

	@Test
	void onlyOneCopyOfTheServiceSendsAtATime() throws Exception {
		placed("A-1");
		try (Connection otherCopy = this.dataSource.getConnection(); Statement lock = otherCopy.createStatement()) {
			otherCopy.setAutoCommit(false);
			lock.execute("SELECT pg_advisory_xact_lock(%d)".formatted(OrderEventSender.LOCK));

			this.sender.sendNewEvents();
			assertThat(unsent()).isEqualTo(1);
			otherCopy.rollback();
		}

		this.sender.sendNewEvents();
		assertThat(unsent()).isZero();
	}

	@Test
	void manyWaitingEventsAreAllSentAtOnce() {
		addProduct("BUSY", 250);
		for (int i = 0; i < 205; i++) {
			placeOrder(this.orderSystem, "A-" + i, "BUSY:1").expectStatus().isCreated();
		}

		this.sender.sendNewEvents();

		assertThat(unsent()).isZero();
		Awaitility.await()
			.atMost(TIMEOUT)
			.until(() -> this.jdbc.queryForObject("SELECT count(*) FROM picking_task", Integer.class) == 205);
	}

	@Test
	void theSenderRunsByItself(@Autowired ScheduledTaskHolder scheduler) {
		assertThat(scheduler.getScheduledTasks()).extracting(Object::toString)
			.anyMatch((task) -> task.contains("OrderEventSender.sendNewEvents"));
	}

	private UUID placed(String externalOrderId) {
		return placeOrder(this.orderSystem, externalOrderId, "SKU-001:1").expectStatus()
			.isCreated()
			.expectBody(OrderResponse.class)
			.returnResult()
			.getResponseBody()
			.id();
	}

	private int unsent() {
		return this.jdbc.queryForObject("SELECT count(*) FROM fulfillment_order_change WHERE published_at IS NULL",
				Integer.class);
	}

	private void awaitTasks(UUID... orders) {
		Awaitility.await()
			.atMost(TIMEOUT)
			.untilAsserted(() -> assertThat(this.jdbc.queryForList("SELECT order_id FROM picking_task", UUID.class))
				.containsExactlyInAnyOrder(orders));
	}

	/** Adds up the pauses without really waiting. */
	private static Duration timeSpentRetrying(Exception ex, Duration limit) {
		BackOffExecution retries = KafkaConfiguration.retriesAfter(ex).start();
		Duration spent = Duration.ZERO;
		for (long pause = 0; pause != BackOffExecution.STOP && spent.compareTo(limit) < 0;) {
			spent = spent.plusMillis(pause);
			pause = retries.nextBackOff();
		}
		return spent;
	}

	/** Sends one more event to every partition and waits for all of them, so everything before them is done. */
	private void awaitEverythingIsHandled() {
		addProduct("MARKER", 3);
		List<UUID> markers = new ArrayList<>();
		for (int partition = 0; partition < 3; partition++) {
			UUID marker = placeOrder(this.orderSystem, "MARKER-" + partition, "MARKER:1").expectBody(OrderResponse.class)
				.returnResult()
				.getResponseBody()
				.id();
			String event = this.json
				.writeValueAsString(OrderEvent.of(marker, 1, OrderStatus.RESERVED, Instant.now()));
			this.kafka.send(OrderEvent.TOPIC, partition, marker.toString(), event).join();
			markers.add(marker);
		}
		Awaitility.await()
			.atMost(TIMEOUT)
			.until(() -> this.jdbc.queryForList("SELECT order_id FROM picking_task", UUID.class).containsAll(markers));
		this.jdbc.update("""
				DELETE FROM picking_task WHERE order_id IN
				(SELECT id FROM fulfillment_order WHERE external_order_id LIKE 'MARKER%')
				""");
	}

	/** Reads the topic from the start until this many messages with the key have arrived. */
	private List<String> received(String topic, String key, int count) {
		List<String> texts = new ArrayList<>();
		try (Consumer<String, String> consumer = this.consumers.createConsumer("test-" + UUID.randomUUID(), "")) {
			consumer.subscribe(List.of(topic));
			Awaitility.await().atMost(TIMEOUT).pollInSameThread().until(() -> {
				for (ConsumerRecord<String, String> message : consumer.poll(Duration.ofMillis(200))) {
					if (key.equals(message.key())) {
						texts.add(message.value());
					}
				}
				return texts.size() >= count;
			});
		}
		return texts;
	}

}
