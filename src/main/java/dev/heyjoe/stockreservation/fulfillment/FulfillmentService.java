package dev.heyjoe.stockreservation.fulfillment;

import java.time.Clock;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Predicate;

import dev.heyjoe.stockreservation.common.NotFoundException;
import dev.heyjoe.stockreservation.reservation.ReservationService;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Sort.Direction;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Takes orders from other systems and moves them through the warehouse. An order and its reservations change in the same
 * transaction. Rows are always locked in this sequence: order, reservations, inventory.
 * <p>
 * READ COMMITTED for the same reason as in {@link ReservationService}.
 */
@Service
class FulfillmentService {

	private final FulfillmentOrderRepository orders;

	private final ReservationService reservations;

	private final OrderItems items;

	private final Clock clock;

	FulfillmentService(FulfillmentOrderRepository orders, ReservationService reservations, OrderItems items,
			Clock clock) {
		this.orders = orders;
		this.reservations = reservations;
		this.items = items;
		this.clock = clock;
	}

	/**
	 * Reserves every product or none. The same order sent again returns the first one,
	 * even after it was cancelled.
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public Placed place(Actor source, String externalOrderId, SortedMap<String, Integer> quantities) {
		this.orders.lockExternalOrderId(source.subject(), externalOrderId);
		Optional<FulfillmentOrder> earlier = this.orders.findByExternalOrderIdForUpdate(source.subject(),
				externalOrderId);
		if (earlier.isPresent()) {
			OrderDetails details = details(earlier.get());
			if (!quantities.equals(quantitiesOf(details.items()))) {
				throw new OrderConflictException("This order already exists with different items.");
			}
			return new Placed(details, false);
		}
		FulfillmentOrder order = this.orders
			.saveAndFlush(new FulfillmentOrder(source, externalOrderId, this.clock.instant()));
		this.reservations.reserveForOrder(order.getId(), quantities);
		return new Placed(details(order), true);
	}

	@Transactional(isolation = Isolation.READ_COMMITTED)
	public OrderDetails cancel(UUID id, Actor actor) {
		return change(id, OrderStatus.CANCELLED, actor, actor::mayCancel,
				() -> this.reservations.releaseForOrder(id));
	}

	@Transactional(isolation = Isolation.READ_COMMITTED)
	public OrderDetails pack(UUID id, Actor actor) {
		return change(id, OrderStatus.PACKED, actor, actor::maySee, () -> {
		});
	}

	@Transactional(isolation = Isolation.READ_COMMITTED)
	public OrderDetails ship(UUID id, Actor actor) {
		return change(id, OrderStatus.SHIPPED, actor, actor::maySee,
				() -> this.reservations.consumeForOrder(id));
	}

	/** Asking for the same change again succeeds, but it only happens once. */
	private OrderDetails change(UUID id, OrderStatus next, Actor actor, Predicate<FulfillmentOrder> isAllowed,
			Runnable stockChange) {
		FulfillmentOrder order = this.orders.findForUpdate(id)
			.filter(isAllowed)
			.orElseThrow(FulfillmentService::unknown);
		if (order.changeTo(next, actor, this.clock.instant())) {
			stockChange.run();
		}
		return details(order);
	}

	/**
	 * Sorted by the moment the order came in.
	 * @param status null for all of them
	 * @param externalOrderId null for all of them. Two systems can use the same number.
	 */
	@Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
	public Page<OrderDetails> list(OrderStatus status, String externalOrderId, boolean newestFirst, int page, int size,
			Actor actor) {
		Set<OrderStatus> statuses = (status != null) ? Set.of(status) : EnumSet.allOf(OrderStatus.class);
		Direction direction = newestFirst ? Direction.DESC : Direction.ASC;
		PageRequest request = PageRequest.of(page, size, Sort.by(direction, "createdAt", "id"));
		String source = actor.worksInWarehouse() ? null : actor.subject();
		Page<FulfillmentOrder> found = this.orders.find(statuses, source, externalOrderId, request);
		Map<UUID, List<ItemResponse>> items = this.items.of(found.map(FulfillmentOrder::getId).getContent());
		return found.map((order) -> new OrderDetails(order, items.get(order.getId())));
	}

	/** REPEATABLE READ, so the order, its products and its history are from the same moment. */
	@Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
	public OrderDetails get(UUID id, Actor actor) {
		return details(
				this.orders.findById(id).filter(actor::maySee).orElseThrow(FulfillmentService::unknown));
	}

	private OrderDetails details(FulfillmentOrder order) {
		return new OrderDetails(order, this.items.of(order.getId()));
	}

	private static SortedMap<String, Integer> quantitiesOf(List<ItemResponse> items) {
		SortedMap<String, Integer> quantities = new TreeMap<>();
		items.forEach((item) -> quantities.put(item.sku(), item.quantity()));
		return quantities;
	}

	private static NotFoundException unknown() {
		return new NotFoundException("Unknown order.");
	}

	record Placed(OrderDetails details, boolean isNew) {
	}

}
