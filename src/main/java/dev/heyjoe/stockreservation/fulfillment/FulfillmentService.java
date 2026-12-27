package dev.heyjoe.stockreservation.fulfillment;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.UUID;

import dev.heyjoe.stockreservation.common.NotFoundException;
import dev.heyjoe.stockreservation.reservation.Reservation;
import dev.heyjoe.stockreservation.reservation.ReservationService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Takes orders from other systems. An order and its reservations change in the same
 * transaction. Rows are always locked in this sequence: order, reservations, inventory.
 * <p>
 * READ COMMITTED for the same reason as in {@link ReservationService}.
 */
@Service
class FulfillmentService {

	private final FulfillmentOrderRepository orders;

	private final ReservationService reservations;

	private final Clock clock;

	FulfillmentService(FulfillmentOrderRepository orders, ReservationService reservations, Clock clock) {
		this.orders = orders;
		this.reservations = reservations;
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
			if (!quantities.equals(quantitiesOf(details.lines()))) {
				throw new OrderConflictException("This order already exists with different items.");
			}
			return new Placed(details, false);
		}
		FulfillmentOrder order = this.orders
			.saveAndFlush(new FulfillmentOrder(source, externalOrderId, this.clock.instant()));
		this.reservations.reserveForOrder(order.getId(), quantities);
		return new Placed(details(order), true);
	}

	/** Cancelling again succeeds without changing anything. */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public OrderDetails cancel(UUID id, Actor source) {
		FulfillmentOrder order = this.orders.findForUpdate(id, source.subject())
			.orElseThrow(FulfillmentService::unknown);
		if (order.cancel(source, this.clock.instant())) {
			this.reservations.releaseForOrder(id);
		}
		return details(order);
	}

	/** REPEATABLE READ, so the order, its products and its history are from the same moment. */
	@Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
	public OrderDetails get(UUID id, Actor source) {
		return details(this.orders.findByIdAndSource(id, source.subject()).orElseThrow(FulfillmentService::unknown));
	}

	private OrderDetails details(FulfillmentOrder order) {
		return new OrderDetails(order, this.reservations.listForOrder(order.getId()));
	}

	private static SortedMap<String, Integer> quantitiesOf(List<Reservation> lines) {
		SortedMap<String, Integer> quantities = new TreeMap<>();
		lines.forEach((line) -> quantities.put(line.getSku(), line.getQuantity()));
		return quantities;
	}

	private static NotFoundException unknown() {
		return new NotFoundException("Unknown order.");
	}

	record Placed(OrderDetails details, boolean isNew) {
	}

}
