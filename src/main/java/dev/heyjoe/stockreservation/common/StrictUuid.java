package dev.heyjoe.stockreservation.common;

import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

/** {@link UUID#fromString} also accepts parts that are too short or too long, and changes them. */
public final class StrictUuid {

	private static final Pattern FORMAT = Pattern.compile("\\p{XDigit}{8}(-\\p{XDigit}{4}){3}-\\p{XDigit}{12}");

	private StrictUuid() {
	}

	/** @return empty if the text is not a complete UUID */
	public static Optional<UUID> parse(String text) {
		return FORMAT.matcher(text).matches() ? Optional.of(UUID.fromString(text)) : Optional.empty();
	}

}
