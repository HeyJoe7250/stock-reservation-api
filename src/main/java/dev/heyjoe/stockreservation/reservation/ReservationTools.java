package dev.heyjoe.stockreservation.reservation;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import dev.heyjoe.stockreservation.common.StrictUuid;
import dev.heyjoe.stockreservation.inventory.Inventory;
import dev.heyjoe.stockreservation.inventory.InventoryService;
import dev.heyjoe.stockreservation.mcp.Caller;
import dev.heyjoe.stockreservation.mcp.Confirmation;
import dev.heyjoe.stockreservation.mcp.InvalidArgumentException;
import dev.heyjoe.stockreservation.mcp.ToolAnswer;
import io.modelcontextprotocol.modern.McpSchema.CallToolOutcome;

import org.springframework.ai.mcp.annotation.McpClientCapability;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.ai.mcp.annotation.context.McpModernRequestContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** The reservations of the user, for an AI assistant. The user must confirm every change. */
@Component
class ReservationTools {

	private final ReservationService reservations;

	private final InventoryService inventory;

	private final Duration holdFor;

	ReservationTools(ReservationService reservations, InventoryService inventory,
			@Value("${reservations.hold-for}") Duration holdFor) {
		this.reservations = reservations;
		this.inventory = inventory;
		this.holdFor = holdFor;
	}

	@McpTool(name = "stock_list_my_reservations", title = "List my reservations", generateOutputSchema = true,
			description = """
					Shows the active reservations of the current user, newest first. \
					The units go back into stock at expiresAt. \
					Reservations that ended are not shown.""",
			annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
					openWorldHint = false))
	MyReservations listMine() {
		return ToolAnswer.of(() -> new MyReservations(
				ReservationResponse.from(this.reservations.listActive(currentUser()), this.inventory)));
	}

	@McpTool(name = "stock_reserve_product", title = "Reserve a product", description = """
			Reserves units of one product for the current user, for a short time. That time cannot be made longer. \
			Do not guess: ask the user first when it is not clear how many single units they want \
			(a negative number, a fraction, boxes or packs), or when the name and the SKU they gave are different products. \
			Make one call for each product, with the total. \
			The user is asked to confirm. \
			Every confirmed call makes a new reservation.""",
			requiredCapabilities = McpClientCapability.ELICITATION_FORM,
			annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = false, idempotentHint = false,
					openWorldHint = false))
	CallToolOutcome reserve(McpModernRequestContext request,
			@McpToolParam(description = "The exact SKU, for example 'SKU-001'. Use stock_search_products to find it.") String sku,
			@McpToolParam(description = "How many single units, at least 1. Never change what the user said to make it fit.") Integer quantity) {
		return ToolAnswer.of(() -> {
			if (quantity == null || quantity < 1) {
				throw new InvalidArgumentException("quantity must be 1 or more.");
			}
			return Confirmation.ask(request, "%d x %s".formatted(quantity, sku), () -> reserveQuestion(sku, quantity),
					(questionId) -> reserve(questionId, sku, quantity));
		});
	}

	/** Looks at the stock only to avoid a useless question. Stock is taken after the answer. */
	private String reserveQuestion(String sku, int quantity) {
		Inventory product = this.inventory.get(sku);
		if (product.getAvailableQuantity() < quantity) {
			throw new InvalidArgumentException("Only %d units of %s are available."
				.formatted(product.getAvailableQuantity(), sku));
		}
		return "Reserve %d x %s (%s)? The units are kept for %d minutes.".formatted(quantity, product.getName(), sku,
				this.holdFor.toMinutes());
	}

	/** The question is the idempotency key, so one yes never reserves twice. */
	private String reserve(UUID questionId, String sku, int quantity) {
		try {
			Reservation reservation = this.reservations.reserve(currentUser(), questionId, sku, quantity);
			return reservation.isActive()
					? "Reserved %d x %s until %s. The id of the reservation is %s.".formatted(quantity, sku,
							reservation.getExpiresAt(), reservation.getId())
					: ended(reservation);
		}
		catch (InsufficientStockException ex) {
			throw new InvalidArgumentException(ex.getMessage());
		}
	}

	@McpTool(name = "stock_release_reservation", title = "Release a reservation", description = """
			Ends one whole reservation of the current user and puts its units back into stock. \
			It cannot release a part of it, or the stock of an order. \
			The user is asked to confirm first. \
			It cannot be undone, and someone else can take the units.""",
			requiredCapabilities = McpClientCapability.ELICITATION_FORM,
			annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = true, idempotentHint = true,
					openWorldHint = false))
	CallToolOutcome release(McpModernRequestContext request,
			@McpToolParam(description = "The id of the reservation. Use stock_list_my_reservations to find it.") String reservationId) {
		return ToolAnswer.of(() -> {
			UUID id = StrictUuid.parse(reservationId)
				.orElseThrow(() -> new InvalidArgumentException("reservationId must be the id of a reservation."));
			return Confirmation.ask(request, id.toString(), () -> releaseQuestion(id), (questionId) -> release(id));
		});
	}

	private String releaseQuestion(UUID id) {
		Reservation reservation = this.reservations.get(id, currentUser());
		if (!reservation.isActive()) {
			throw new InvalidArgumentException(ended(reservation));
		}
		return "Release %d x %s (%s)? The units go back into stock and someone else can take them.".formatted(
				reservation.getQuantity(), this.inventory.get(reservation.getSku()).getName(), reservation.getSku());
	}

	private String release(UUID id) {
		this.reservations.release(id, currentUser());
		return ended(this.reservations.get(id, currentUser()));
	}

	private static String ended(Reservation reservation) {
		return "Reservation %s has ended (%s). %d x %s went back into stock.".formatted(reservation.getId(),
				reservation.getStatus(), reservation.getQuantity(), reservation.getSku());
	}

	private static String currentUser() {
		return Caller.current().getToken().getSubject();
	}

	/** A tool must answer with an object, not with a bare list. */
	record MyReservations(List<ReservationResponse> items) {
	}

}
