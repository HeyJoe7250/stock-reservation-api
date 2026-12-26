package dev.heyjoe.stockreservation.reservation;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

/**
 * Refers to its product by SKU rather than by association, so no managed inventory
 * entity can go stale next to the atomic stock updates.
 */
@Entity
public class Reservation {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	private String ownerSubject;

	private String sku;

	private int quantity;

	@Enumerated(EnumType.STRING)
	private ReservationStatus status;

	private Instant createdAt;

	private Instant releasedAt;

	protected Reservation() {
	}

	Reservation(String ownerSubject, String sku, int quantity, Instant createdAt) {
		this.ownerSubject = ownerSubject;
		this.sku = sku;
		this.quantity = quantity;
		this.status = ReservationStatus.ACTIVE;
		this.createdAt = createdAt;
	}

	boolean isReleased() {
		return this.status == ReservationStatus.RELEASED;
	}

	void release(Instant releasedAt) {
		this.status = ReservationStatus.RELEASED;
		this.releasedAt = releasedAt;
	}

	public UUID getId() {
		return this.id;
	}

	public String getSku() {
		return this.sku;
	}

	public int getQuantity() {
		return this.quantity;
	}

	public ReservationStatus getStatus() {
		return this.status;
	}

	public Instant getCreatedAt() {
		return this.createdAt;
	}

	public Instant getReleasedAt() {
		return this.releasedAt;
	}

}
