package dev.heyjoe.stockreservation.reservation;

import java.util.List;

import dev.heyjoe.stockreservation.mcp.Caller;
import dev.heyjoe.stockreservation.mcp.ToolAnswer;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.stereotype.Component;

/** The reservations of the user, for an AI assistant. */
@Component
class ReservationTools {

	private final ReservationService reservations;

	ReservationTools(ReservationService reservations) {
		this.reservations = reservations;
	}

	@McpTool(name = "stock_list_my_reservations", title = "List my reservations", generateOutputSchema = true,
			description = """
					Shows the active reservations of the current user, newest first. \
					The units go back into stock at expiresAt. \
					Reservations that ended are not shown.""",
			annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
					openWorldHint = false))
	MyReservations listMine() {
		return ToolAnswer.of(() -> new MyReservations(this.reservations.listActive(Caller.current().getToken().getSubject())
			.stream()
			.map(ReservationResponse::from)
			.toList()));
	}

	/** A tool must answer with an object, not with a bare list. */
	record MyReservations(List<ReservationResponse> items) {
	}

}
