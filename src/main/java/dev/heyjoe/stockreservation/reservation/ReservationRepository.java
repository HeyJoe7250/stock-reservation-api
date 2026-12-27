package dev.heyjoe.stockreservation.reservation;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ReservationRepository extends JpaRepository<Reservation, UUID> {

	Optional<Reservation> findByIdAndOwnerSubject(UUID id, String ownerSubject);

	List<Reservation> findByOwnerSubjectAndStatusOrderByCreatedAtDesc(String ownerSubject, ReservationStatus status);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT r FROM Reservation r WHERE r.id = :id AND r.ownerSubject = :ownerSubject")
	Optional<Reservation> findForUpdate(UUID id, String ownerSubject);

	List<Reservation> findByOrderIdInOrderBySku(Collection<UUID> orderIds);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT r FROM Reservation r WHERE r.orderId = :orderId")
	List<Reservation> findByOrderForUpdate(UUID orderId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT r FROM Reservation r WHERE r.id = :id")
	Optional<Reservation> findForUpdate(UUID id);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT r FROM Reservation r WHERE r.ownerSubject = :ownerSubject AND r.idempotencyKey = :idempotencyKey")
	Optional<Reservation> findByKeyForUpdate(String ownerSubject, UUID idempotencyKey);

	@Query("SELECT r.id FROM Reservation r WHERE r.status = ACTIVE AND r.expiresAt <= :now ORDER BY r.expiresAt")
	List<UUID> findDue(Instant now);

	/**
	 * Makes requests with the same key wait for each other until the transaction ends. A
	 * row lock cannot do this, because the first request has no row yet.
	 */
	@Query(nativeQuery = true,
			value = "SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(:ownerSubject || ' ' || :idempotencyKey, 0))")
	int lockKey(String ownerSubject, String idempotencyKey);

}
