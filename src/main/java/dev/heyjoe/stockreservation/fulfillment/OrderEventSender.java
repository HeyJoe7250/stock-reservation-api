package dev.heyjoe.stockreservation.fulfillment;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.KafkaException;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Sends the changes that are saved in the order history to Kafka. A request never waits
 * for Kafka, and nothing is lost while Kafka is down.
 * <p>
 * A change is marked as sent after Kafka has confirmed it. If the service stops in
 * between, it is sent again, so readers must accept the same event twice.
 */
@Component
class OrderEventSender {

	/** Any number that no other advisory lock of this database uses. */
	static final long LOCK = 7_250_001;

	private static final int BATCH = 100;

	private static final Logger log = LoggerFactory.getLogger(OrderEventSender.class);

	private final JdbcTemplate jdbc;

	private final TransactionTemplate transaction;

	private final KafkaTemplate<String, String> kafka;

	private final KafkaAdmin topics;

	private final JsonMapper json;

	private boolean topicsExist;

	OrderEventSender(JdbcTemplate jdbc, TransactionTemplate transaction, KafkaTemplate<String, String> kafka,
			KafkaAdmin topics, JsonMapper json) {
		this.jdbc = jdbc;
		this.transaction = transaction;
		this.kafka = kafka;
		this.topics = topics;
		this.json = json;
	}

	@Scheduled(initialDelayString = "${order-events.send-every}", fixedDelayString = "${order-events.send-every}")
	void sendNewEvents() {
		if (!createTopics()) {
			return;
		}
		boolean isMoreWaiting;
		do {
			isMoreWaiting = this.transaction.execute((status) -> sendBatch());
		}
		while (isMoreWaiting);
	}

	/**
	 * Spring creates the topics only while the service starts. If Kafka was down at that
	 * moment, this does it later. Sending without it could create a topic with the wrong
	 * number of partitions.
	 */
	private boolean createTopics() {
		if (!this.topicsExist) {
			try {
				this.topicsExist = this.topics.initialize();
			}
			catch (IllegalStateException ex) {
				log.warn("Kafka is not ready. The next check tries again.", ex);
			}
		}
		return this.topicsExist;
	}

	/**
	 * Only one copy of the service sends at a time, because two could mix up the sequence.
	 * No row is locked, so orders can change while this waits for Kafka.
	 */
	private boolean sendBatch() {
		if (!this.jdbc.queryForObject("SELECT pg_try_advisory_xact_lock(?)", Boolean.class, LOCK)) {
			return false;
		}
		List<Waiting> waiting = this.jdbc.query("""
				SELECT position, order_id, sequence, status, changed_at
				FROM fulfillment_order_change
				WHERE published_at IS NULL
				ORDER BY position
				LIMIT ?
				""", (row, i) -> new Waiting(row.getLong("position"),
				OrderEvent.of(row.getObject("order_id", UUID.class), row.getInt("sequence"),
						OrderStatus.valueOf(row.getString("status")), row.getTimestamp("changed_at").toInstant())),
				BATCH);
		int sent = send(waiting);
		// "published_at IS NULL" looks needless, but with it the index on waiting changes is used.
		this.jdbc.batchUpdate("""
				UPDATE fulfillment_order_change SET published_at = now()
				WHERE position = ? AND published_at IS NULL
				""", waiting.subList(0, sent), BATCH, (update, event) -> update.setLong(1, event.position()));
		return sent == BATCH;
	}

	/**
	 * @return how many Kafka confirmed. It stops counting at the first failure, so
	 * everything from there on is sent again, in the right sequence.
	 */
	private int send(List<Waiting> events) {
		List<CompletableFuture<SendResult<String, String>>> confirmations = new ArrayList<>();
		int confirmed = 0;
		try {
			for (Waiting waiting : events) {
				OrderEvent event = waiting.event();
				confirmations.add(this.kafka.send(OrderEvent.TOPIC, event.orderId().toString(),
						this.json.writeValueAsString(event)));
			}
			for (CompletableFuture<?> confirmation : confirmations) {
				confirmation.get();
				confirmed++;
			}
		}
		catch (KafkaException | ExecutionException ex) {
			log.warn("Kafka did not accept {} order events. The next check tries again.", events.size() - confirmed, ex);
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
		}
		return confirmed;
	}

	private record Waiting(long position, OrderEvent event) {
	}

}
