package dev.heyjoe.stockreservation.fulfillment;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

import dev.heyjoe.stockreservation.common.NotFoundException;
import dev.heyjoe.stockreservation.reservation.Reservation;
import dev.heyjoe.stockreservation.reservation.ReservationService;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * The lock on the order also protects its task. So of two workers who start the same
 * task, or a worker and someone who cancels the order, only one succeeds.
 */
@Service
class PickingService {

	private final PickingTaskRepository tasks;

	private final FulfillmentOrderRepository orders;

	private final ReservationService reservations;

	private final Clock clock;

	PickingService(PickingTaskRepository tasks, FulfillmentOrderRepository orders, ReservationService reservations,
			Clock clock) {
		this.tasks = tasks;
		this.orders = orders;
		this.reservations = reservations;
		this.clock = clock;
	}

	/**
	 * Safe to call more than once for the same order. An order that was cancelled in the
	 * meantime gets no task.
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void createTask(UUID orderId) {
		FulfillmentOrder order = this.orders.findForUpdate(orderId)
			.orElseThrow(() -> new NotFoundException("Unknown order."));
		if (order.getStatus() == OrderStatus.RESERVED && !this.tasks.existsByOrderId(orderId)) {
			this.tasks.save(new PickingTask(order));
		}
	}

	/** Oldest order first. */
	@Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
	public Page<TaskDetails> list(TaskStatus status, int page, int size) {
		Page<PickingTask> found = this.tasks.findByOrderStatusIn(status.orderStatuses(),
				PageRequest.of(page, size, Sort.by("createdAt", "id")));
		Map<UUID, List<Reservation>> lines = this.reservations
			.listForOrders(found.map((task) -> task.getOrder().getId()).getContent());
		return found.map((task) -> new TaskDetails(task, lines.get(task.getOrder().getId())));
	}

	/** Starting your own task again succeeds without changing anything. */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public TaskDetails start(UUID id, Actor worker) {
		return change(id, (task) -> task.start(worker, this.clock.instant()));
	}

	/** Means that everything was collected. Completing again succeeds without changing anything. */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public TaskDetails complete(UUID id, Actor actor) {
		return change(id, (task) -> task.complete(actor, this.clock.instant()));
	}

	private TaskDetails change(UUID id, Consumer<PickingTask> change) {
		UUID orderId = this.tasks.findOrderId(id).orElseThrow(PickingService::unknown);
		this.orders.findForUpdate(orderId).orElseThrow(PickingService::unknown);
		PickingTask task = this.tasks.findById(id).orElseThrow(PickingService::unknown);
		change.accept(task);
		return new TaskDetails(task, this.reservations.listForOrder(orderId));
	}

	private static NotFoundException unknown() {
		return new NotFoundException("Unknown picking task.");
	}

}
