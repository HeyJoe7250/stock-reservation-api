package dev.heyjoe.stockreservation.fulfillment;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Creates a picking task for every new order, without anyone asking for it. */
@Component
class OrderEventListener {

	private final PickingService picking;

	private final JsonMapper json;

	OrderEventListener(PickingService picking, JsonMapper json) {
		this.picking = picking;
		this.json = json;
	}

	@KafkaListener(topics = OrderEvent.TOPIC, groupId = "picking-tasks")
	void onOrderEvent(ConsumerRecord<String, String> message) {
		OrderEvent event = read(message.value());
		if (event.type().equals(OrderEvent.RESERVED)) {
			this.picking.createTask(event.orderId());
		}
	}

	private OrderEvent read(String text) {
		OrderEvent event;
		try {
			event = (text != null) ? this.json.readValue(text, OrderEvent.class) : null;
		}
		catch (JacksonException ex) {
			throw new InvalidOrderEventException("Not an order event.", ex);
		}
		if (event == null || event.type() == null || event.orderId() == null
				|| event.version() != OrderEvent.VERSION) {
			throw new InvalidOrderEventException("Not an order event of version " + OrderEvent.VERSION + ".", null);
		}
		return event;
	}

}
