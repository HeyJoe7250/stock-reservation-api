package dev.heyjoe.stockreservation.fulfillment;

import java.time.Duration;

import dev.heyjoe.stockreservation.common.NotFoundException;
import org.apache.kafka.clients.admin.NewTopic;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.boot.kafka.autoconfigure.KafkaConnectionDetails;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaAdmin.NewTopics;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.ConsumerAwareRecordRecoverer;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.util.backoff.BackOff;
import org.springframework.util.backoff.ExponentialBackOff;

@Configuration(proxyBeanMethods = false)
class KafkaConfiguration {

	private static final Logger log = LoggerFactory.getLogger(KafkaConfiguration.class);

	/**
	 * A name that does not exist yet is fine, so the service starts while Kafka is away. But
	 * that also hides a missing or wrong setting, so this checks it.
	 */
	KafkaConfiguration(KafkaConnectionDetails kafka) {
		for (String server : kafka.getBootstrapServers()) {
			if (!server.matches(".+:\\d+")) {
				throw new IllegalStateException(
						"KAFKA_BOOTSTRAP_SERVERS must look like host:port, but is '%s'.".formatted(server));
			}
		}
	}

	/** Events of one order go to the same partition, which keeps them in sequence. */
	@Bean
	NewTopics topics() {
		return new NewTopics(topic(OrderEvent.TOPIC), topic(OrderEvent.DEAD_LETTER_TOPIC));
	}

	private static NewTopic topic(String name) {
		return TopicBuilder.name(name).partitions(3).build();
	}

	/**
	 * An event that cannot be handled goes to the dead letter topic, so it does not block
	 * the events behind it.
	 */
	@Bean
	DefaultErrorHandler retryThenSetAside(KafkaTemplate<String, String> kafka) {
		DeadLetterPublishingRecoverer deadLetterTopic = new DeadLetterPublishingRecoverer(kafka);
		// With the consumer it can see which partitions exist, and pick another one if needed.
		ConsumerAwareRecordRecoverer setAside = (message, consumer, ex) -> {
			deadLetterTopic.accept(message, consumer, ex);
			log.error("Could not handle the event of order {}. It is now in {}.", message.key(),
					OrderEvent.DEAD_LETTER_TOPIC, ex);
		};
		DefaultErrorHandler handler = new DefaultErrorHandler(setAside);
		handler.setBackOffFunction((message, ex) -> retriesAfter(ex));
		handler.addNotRetryableExceptions(InvalidOrderEventException.class, NotFoundException.class);
		return handler;
	}

	/**
	 * Ten minutes, but without a limit while the database cannot be reached. The events
	 * behind this one could not be handled then either.
	 */
	static BackOff retriesAfter(Exception ex) {
		ExponentialBackOff backOff = new ExponentialBackOff(500, 2);
		backOff.setMaxInterval(Duration.ofSeconds(30).toMillis());
		if (!(ex instanceof CannotCreateTransactionException)) {
			backOff.setMaxElapsedTime(Duration.ofMinutes(10).toMillis());
		}
		return backOff;
	}

}
