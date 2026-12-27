package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;

/** The work of collecting the products of one order. */
@Entity
class PickingTask {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@OneToOne(optional = false)
	@JoinColumn(name = "order_id")
	private FulfillmentOrder order;

	/** Of the order, so a task that was created late does not move to the back of the list. */
	private Instant createdAt;

	/** The subject of the worker who started it. */
	private String worker;

	private String workerName;

	protected PickingTask() {
	}

	PickingTask(FulfillmentOrder order) {
		this.order = order;
		this.createdAt = order.getCreatedAt();
	}

	void start(Actor worker, Instant now) {
		if (this.worker != null && !isOf(worker)) {
			throw new OrderConflictException("Another worker has already started this task.");
		}
		this.order.changeTo(OrderStatus.PICKING, worker, now);
		this.worker = worker.subject();
		this.workerName = worker.name();
	}

	/** A supervisor can finish it for a worker who is away. Otherwise the order would be stuck. */
	void complete(Actor actor, Instant now) {
		if (this.worker != null && !isOf(actor) && !actor.isSupervisor()) {
			throw new OrderConflictException("Another worker has started this task.");
		}
		this.order.changeTo(OrderStatus.PICKED, actor, now);
	}

	private boolean isOf(Actor actor) {
		return actor.subject().equals(this.worker);
	}

	UUID getId() {
		return this.id;
	}

	FulfillmentOrder getOrder() {
		return this.order;
	}

	Instant getCreatedAt() {
		return this.createdAt;
	}

	String getWorkerName() {
		return this.workerName;
	}

}
