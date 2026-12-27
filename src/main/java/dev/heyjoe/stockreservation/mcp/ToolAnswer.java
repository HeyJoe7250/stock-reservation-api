package dev.heyjoe.stockreservation.mcp;

import java.util.function.Supplier;

import dev.heyjoe.stockreservation.common.NotFoundException;
import io.modelcontextprotocol.modern.McpException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** The assistant reads the message of every exception, so only messages meant for users may leave. */
public final class ToolAnswer {

	private static final Logger log = LoggerFactory.getLogger(ToolAnswer.class);

	private ToolAnswer() {
	}

	public static <T> T of(Supplier<T> action) {
		try {
			return action.get();
		}
		catch (InvalidArgumentException | NotFoundException | McpException ex) {
			throw ex;
		}
		catch (RuntimeException ex) {
			log.error("An MCP tool failed", ex);
			throw new IllegalStateException("An unexpected error occurred. Try again later.");
		}
	}

}
