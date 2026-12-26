package dev.heyjoe.stockreservation.reservation;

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

}
