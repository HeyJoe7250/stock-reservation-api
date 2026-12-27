package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import org.hibernate.annotations.ListIndexBase;

/** An order from another system. Its products are the reservations that carry its ID. */
@Entity
public class FulfillmentOrder {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	/** The subject of the system that sent the order. */
	private String source;

	/** The number that system gave the order. Two systems can use the same one. */
	private String externalOrderId;

	@Enumerated(EnumType.STRING)
	private OrderStatus status;

	private Instant createdAt;

	@ElementCollection(fetch = FetchType.EAGER)
	@CollectionTable(name = "fulfillment_order_change", joinColumns = @JoinColumn(name = "order_id"))
	@OrderColumn(name = "sequence")
	@ListIndexBase(1)
	private List<OrderChange> history = new ArrayList<>();

	protected FulfillmentOrder() {
	}

	FulfillmentOrder(Actor source, String externalOrderId, Instant createdAt) {
		this.source = source.subject();
		this.externalOrderId = externalOrderId;
		this.createdAt = createdAt;
		changeTo(OrderStatus.RESERVED, source, createdAt);
	}

	/** @return false if it was cancelled before */
	boolean cancel(Actor actor, Instant now) {
		if (this.status == OrderStatus.CANCELLED) {
			return false;
		}
		changeTo(OrderStatus.CANCELLED, actor, now);
		return true;
	}

	private void changeTo(OrderStatus status, Actor actor, Instant now) {
		this.status = status;
		this.history.add(new OrderChange(status, now, actor.subject(), actor.name()));
	}

	UUID getId() {
		return this.id;
	}

	String getExternalOrderId() {
		return this.externalOrderId;
	}

	OrderStatus getStatus() {
		return this.status;
	}

	Instant getCreatedAt() {
		return this.createdAt;
	}

	List<OrderChange> getHistory() {
		return List.copyOf(this.history);
	}

}
