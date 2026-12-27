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

	/** Null for a reservation that belongs to an order. */
	private String ownerSubject;

	/** Null for a reservation that belongs to a user. */
	private UUID orderId;

	private UUID idempotencyKey;

	private String sku;

	private int quantity;

	@Enumerated(EnumType.STRING)
	private ReservationStatus status;

	private Instant createdAt;

	/** Null for a reservation that never expires. */
	private Instant expiresAt;

	/** When the stock was given back, by the customer or because it expired. */
	private Instant releasedAt;

	protected Reservation() {
	}

	private Reservation(String sku, int quantity, Instant createdAt) {
		this.sku = sku;
		this.quantity = quantity;
		this.status = ReservationStatus.ACTIVE;
		this.createdAt = createdAt;
	}

	static Reservation forUser(String ownerSubject, UUID idempotencyKey, String sku, int quantity, Instant createdAt,
			Instant expiresAt) {
		Reservation reservation = new Reservation(sku, quantity, createdAt);
		reservation.ownerSubject = ownerSubject;
		reservation.idempotencyKey = idempotencyKey;
		reservation.expiresAt = expiresAt;
		return reservation;
	}

	/** Never expires, because someone may be collecting the products already. */
	static Reservation forOrder(UUID orderId, String sku, int quantity, Instant createdAt) {
		Reservation reservation = new Reservation(sku, quantity, createdAt);
		reservation.orderId = orderId;
		return reservation;
	}

	boolean isFor(String sku, int quantity) {
		return this.sku.equals(sku) && this.quantity == quantity;
	}

	boolean isActive() {
		return this.status == ReservationStatus.ACTIVE;
	}

	boolean isDue(Instant now) {
		return this.expiresAt != null && !this.expiresAt.isAfter(now);
	}

	void end(ReservationStatus reason, Instant releasedAt) {
		this.status = reason;
		this.releasedAt = releasedAt;
	}

	/** The units left the warehouse, so there is nothing to give back. */
	void consume() {
		this.status = ReservationStatus.CONSUMED;
	}

	public UUID getId() {
		return this.id;
	}

	public UUID getOrderId() {
		return this.orderId;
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

	public Instant getExpiresAt() {
		return this.expiresAt;
	}

	public Instant getReleasedAt() {
		return this.releasedAt;
	}

}
