package dev.heyjoe.stockreservation.security;

/** The names of the roles in the "roles" claim of a token. */
public final class Roles {

	/** Another system that sends orders. */
	public static final String ORDER_SYSTEM = "order-system";

	/** Picks, packs and ships orders. */
	public static final String WORKER = "warehouse-worker";

	/** Can do everything a worker can, cancel any order and finish the task of someone else. */
	public static final String SUPERVISOR = "warehouse-supervisor";

	private Roles() {
	}

}
