package dev.heyjoe.stockreservation.mcp;

import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;

import io.modelcontextprotocol.modern.McpSchema.CallToolOutcome;
import io.modelcontextprotocol.modern.McpSchema.CallToolResult;
import io.modelcontextprotocol.modern.McpSchema.ElicitFormRequest;
import io.modelcontextprotocol.modern.McpSchema.ElicitResult;
import io.modelcontextprotocol.modern.McpSchema.InputRequiredResult;
import io.modelcontextprotocol.modern.McpSchema.TextContent;

import org.springframework.ai.mcp.annotation.context.McpModernRequestContext;

/**
 * Asks the user before a tool changes something. The first call only returns the question.
 * The program of the user shows it, and sends the same call again with the answer.
 * <p>
 * The state travels with the question and comes back with the answer. The MCP server signs
 * it, so nobody can change it, and it expires.
 */
public final class Confirmation {

	private static final String KEY = "confirm";

	private static final Map<String, Object> NOTHING_TO_FILL_IN = Map.of("type", "object", "properties", Map.of());

	private Confirmation() {
	}

	/**
	 * @param subject what the user agrees to. An answer about something else, or from
	 * another user, does not count.
	 * @param question only needed for the first call
	 * @param action what happens after a yes. It gets the id of the question, which stays
	 * the same if the answer arrives twice.
	 */
	public static CallToolOutcome ask(McpModernRequestContext request, String subject, Supplier<String> question,
			Function<UUID, String> action) {
		String expected = Caller.current().getToken().getSubject() + "\n" + subject;
		ElicitResult answer = request.inputResponse(KEY, ElicitResult.class);
		String[] state = (request.requestState() != null) ? request.requestState().split("\n", 2) : new String[0];
		if (answer == null || state.length != 2 || !state[1].equals(expected)) {
			return InputRequiredResult.builder()
				.elicit(KEY, ElicitFormRequest.builder(question.get(), NOTHING_TO_FILL_IN).build())
				.requestState(UUID.randomUUID() + "\n" + expected)
				.build();
		}
		String result = (answer.action() == ElicitResult.Action.ACCEPT) ? action.apply(UUID.fromString(state[0]))
				: "The user did not agree, so nothing was changed.";
		return CallToolResult.builder().addContent(TextContent.builder(result).build()).isError(false).build();
	}

}
