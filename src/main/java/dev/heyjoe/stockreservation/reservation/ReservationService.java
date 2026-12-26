package dev.heyjoe.stockreservation.reservation;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import dev.heyjoe.stockreservation.common.NotFoundException;
import dev.heyjoe.stockreservation.inventory.InventoryRepository;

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

	ReservationService(ReservationRepository reservations, InventoryRepository inventory, Clock clock) {
		this.reservations = reservations;
		this.inventory = inventory;
		this.clock = clock;
	}

	/**
	 * Repeating a request with the same key returns the first reservation, even after it was
	 * released, and takes no more stock. A refused request is not remembered.
	 * @param idempotencyKey null to reserve again every time
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public Reservation reserve(String ownerSubject, UUID idempotencyKey, String sku, int quantity) {
		if (idempotencyKey != null) {
			this.reservations.lockKey(ownerSubject, idempotencyKey.toString());
			Optional<Reservation> earlier = this.reservations.findByOwnerSubjectAndIdempotencyKey(ownerSubject,
					idempotencyKey);
			if (earlier.isPresent()) {
				return earlier.filter((reservation) -> reservation.isFor(sku, quantity))
					.orElseThrow(IdempotencyKeyReusedException::new);
			}
		}
		if (this.inventory.deductIfAvailable(sku, quantity) == 0) {
			if (!this.inventory.existsById(sku)) {
				throw new NotFoundException("Unknown SKU.");
			}
			throw new InsufficientStockException();
		}
		return this.reservations
			.saveAndFlush(new Reservation(ownerSubject, idempotencyKey, sku, quantity, this.clock.instant()));
	}

	/** Releasing an already released reservation succeeds without changing anything. */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void release(UUID id, String ownerSubject) {
		Reservation reservation = this.reservations.findForUpdate(id, ownerSubject)
			.orElseThrow(ReservationService::unknown);
		if (reservation.isReleased()) {
			return;
		}
		reservation.release(this.clock.instant());
		this.reservations.flush();
		if (this.inventory.restore(reservation.getSku(), reservation.getQuantity()) != 1) {
			throw new IllegalStateException("No inventory row for reservation " + id);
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
