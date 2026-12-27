package dev.heyjoe.stockreservation.reservation;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.SortedMap;
import java.util.UUID;
import java.util.stream.Collectors;

import dev.heyjoe.stockreservation.common.NotFoundException;
import dev.heyjoe.stockreservation.inventory.InventoryRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Keeps available stock plus active reservations equal to total stock. Users only see
 * their own reservations: someone else's is reported exactly like one that does not exist.
 * <p>
 * The write methods state READ COMMITTED because they depend on it: a statement that
 * waited for a row lock continues with the latest committed row. Stricter levels would
 * fail such a transaction instead and require retries.
 */
@Service
public class ReservationService {

	private final ReservationRepository reservations;

	private final InventoryRepository inventory;

	private final Clock clock;

	private final Duration holdFor;

	ReservationService(ReservationRepository reservations, InventoryRepository inventory, Clock clock,
			@Value("${reservations.hold-for}") Duration holdFor) {
		this.reservations = reservations;
		this.inventory = inventory;
		this.clock = clock;
		this.holdFor = holdFor;
	}

	/**
	 * Repeating a request with the same key returns the first reservation, even after it
	 * ended, and takes no more stock. A refused request is not remembered.
	 * @param idempotencyKey null to reserve again every time
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public Reservation reserve(String ownerSubject, UUID idempotencyKey, String sku, int quantity) {
		if (idempotencyKey != null) {
			this.reservations.lockKey(ownerSubject, idempotencyKey.toString());
			Optional<Reservation> earlier = this.reservations.findByKeyForUpdate(ownerSubject, idempotencyKey);
			if (earlier.isPresent()) {
				return repeat(earlier.get(), sku, quantity);
			}
		}
		deduct(sku, quantity);
		Instant now = this.clock.instant();
		return this.reservations.saveAndFlush(Reservation.forUser(ownerSubject, idempotencyKey, sku, quantity, now,
				now.plus(this.holdFor)));
	}

	/**
	 * Part of the caller's transaction: if one product fails, the order fails. Stock is
	 * locked in the order of the SKUs, so two orders cannot wait for each other.
	 */
	@Transactional(propagation = Propagation.MANDATORY)
	public void reserveForOrder(UUID orderId, SortedMap<String, Integer> quantities) {
		Instant now = this.clock.instant();
		quantities.forEach((sku, quantity) -> {
			deduct(sku, quantity);
			this.reservations.save(Reservation.forOrder(orderId, sku, quantity, now));
		});
		this.reservations.flush();
	}

	private void deduct(String sku, int quantity) {
		if (this.inventory.deductIfAvailable(sku, quantity) == 0) {
			throw this.inventory.existsById(sku) ? new InsufficientStockException(sku)
					: new NotFoundException("Unknown SKU %s.".formatted(sku));
		}
	}

	/** A reservation that is due ends here, so nobody hears that it is active seconds before it expires. */
	private Reservation repeat(Reservation earlier, String sku, int quantity) {
		if (!earlier.isFor(sku, quantity)) {
			throw new IdempotencyKeyReusedException();
		}
		if (earlier.isDue(this.clock.instant())) {
			end(earlier, ReservationStatus.EXPIRED);
		}
		return earlier;
	}

	/** Releasing a reservation that already ended succeeds without changing anything. */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void release(UUID id, String ownerSubject) {
		Reservation reservation = this.reservations.findForUpdate(id, ownerSubject)
			.orElseThrow(ReservationService::unknown);
		end(reservation, ReservationStatus.RELEASED);
	}

	/** Part of the caller's transaction, which holds the lock on the order. */
	@Transactional(propagation = Propagation.MANDATORY)
	public void releaseForOrder(UUID orderId) {
		lockForOrder(orderId).forEach((reservation) -> end(reservation, ReservationStatus.RELEASED));
	}

	/** Part of the caller's transaction, which holds the lock on the order. */
	@Transactional(propagation = Propagation.MANDATORY)
	public void consumeForOrder(UUID orderId) {
		lockForOrder(orderId).forEach((reservation) -> {
			reservation.consume();
			requireProduct(reservation, this.inventory.removeReserved(reservation.getSku(), reservation.getQuantity()));
		});
	}

	/** Sorted here, because a database can sort text differently from {@link #reserveForOrder}. */
	private List<Reservation> lockForOrder(UUID orderId) {
		return this.reservations.findByOrderForUpdate(orderId)
			.stream()
			.sorted(Comparator.comparing(Reservation::getSku))
			.toList();
	}

	/** Does nothing if the customer released the reservation just before. */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void expire(UUID id) {
		Reservation reservation = this.reservations.findForUpdate(id).orElseThrow(ReservationService::unknown);
		end(reservation, ReservationStatus.EXPIRED);
	}

	/** The caller holds the lock on the reservation, so its stock is given back only once. */
	private void end(Reservation reservation, ReservationStatus reason) {
		if (!reservation.isActive()) {
			return;
		}
		reservation.end(reason, this.clock.instant());
		this.reservations.flush();
		requireProduct(reservation, this.inventory.restore(reservation.getSku(), reservation.getQuantity()));
	}

	private static void requireProduct(Reservation reservation, int updatedRows) {
		if (updatedRows != 1) {
			throw new IllegalStateException("No inventory row for reservation " + reservation.getId());
		}
	}

	/** Active reservations only, newest first. */
	@Transactional(readOnly = true)
	public List<Reservation> listActive(String ownerSubject) {
		return this.reservations.findByOwnerSubjectAndStatusOrderByCreatedAtDesc(ownerSubject,
				ReservationStatus.ACTIVE);
	}

	/** The products of an order, sorted by SKU, whatever their status. */
	@Transactional(readOnly = true)
	public List<Reservation> listForOrder(UUID orderId) {
		return listForOrders(List.of(orderId)).get(orderId);
	}

	/** All orders at once, so a long list of orders needs only one query. */
	@Transactional(readOnly = true)
	public Map<UUID, List<Reservation>> listForOrders(Collection<UUID> orderIds) {
		return this.reservations.findByOrderIdInOrderBySku(orderIds)
			.stream()
			.collect(Collectors.groupingBy(Reservation::getOrderId));
	}

	@Transactional(readOnly = true)
	public Reservation get(UUID id, String ownerSubject) {
		return this.reservations.findByIdAndOwnerSubject(id, ownerSubject)
			.orElseThrow(ReservationService::unknown);
	}

	private static NotFoundException unknown() {
		return new NotFoundException("Unknown reservation.");
	}

}
