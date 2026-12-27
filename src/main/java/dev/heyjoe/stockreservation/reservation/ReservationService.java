package dev.heyjoe.stockreservation.reservation;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import dev.heyjoe.stockreservation.common.NotFoundException;
import dev.heyjoe.stockreservation.inventory.InventoryRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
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
		if (this.inventory.deductIfAvailable(sku, quantity) == 0) {
			if (!this.inventory.existsById(sku)) {
				throw new NotFoundException("Unknown SKU.");
			}
			throw new InsufficientStockException();
		}
		Instant now = this.clock.instant();
		return this.reservations.saveAndFlush(
				new Reservation(ownerSubject, idempotencyKey, sku, quantity, now, now.plus(this.holdFor)));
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
		if (this.inventory.restore(reservation.getSku(), reservation.getQuantity()) != 1) {
			throw new IllegalStateException("No inventory row for reservation " + reservation.getId());
		}
	}

	/** Active reservations only, newest first. */
	@Transactional(readOnly = true)
	public List<Reservation> listActive(String ownerSubject) {
		return this.reservations.findByOwnerSubjectAndStatusOrderByCreatedAtDesc(ownerSubject,
				ReservationStatus.ACTIVE);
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
