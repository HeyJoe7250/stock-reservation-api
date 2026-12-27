package dev.heyjoe.stockreservation.fulfillment;

import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import dev.heyjoe.stockreservation.security.Roles;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.core.oidc.StandardClaimNames;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/**
 * Who asks for something, always taken from the validated token.
 * @param subject never changes and is unique
 * @param name for people who read the history
 */
record Actor(String subject, String name, Set<String> authorities) {

	static Actor from(JwtAuthenticationToken caller) {
		String subject = caller.getToken().getSubject();
		String name = caller.getToken().getClaimAsString(StandardClaimNames.PREFERRED_USERNAME);
		return new Actor(subject, Objects.requireNonNullElse(name, subject),
				caller.getAuthorities().stream().map(GrantedAuthority::getAuthority).collect(Collectors.toSet()));
	}

	boolean isSupervisor() {
		return has(Roles.SUPERVISOR);
	}

	/** Another system only sees the orders it sent. The warehouse sees all of them. */
	boolean maySee(FulfillmentOrder order) {
		return worksInWarehouse() || order.isFrom(this);
	}

	boolean mayCancel(FulfillmentOrder order) {
		return isSupervisor() || order.isFrom(this);
	}

	boolean worksInWarehouse() {
		return has(Roles.WORKER) || isSupervisor();
	}

	private boolean has(String role) {
		return this.authorities.contains("ROLE_" + role);
	}

}
