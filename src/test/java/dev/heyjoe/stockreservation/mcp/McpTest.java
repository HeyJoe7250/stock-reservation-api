package dev.heyjoe.stockreservation.mcp;

import java.util.concurrent.atomic.AtomicReference;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.assertj.core.api.AbstractStringAssert;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

/** Sends the raw requests of an AI assistant, as the MCP specification of 2026-07-28 describes them. */
abstract class McpTest extends IntegrationTest {

	private static final String VERSION = "2026-07-28";

	protected RestTestClient.ResponseSpec listTools(RestTestClient client) {
		return send(client, "tools/list", null, "", "{}");
	}

	/** @param arguments a JSON object */
	protected RestTestClient.ResponseSpec callTool(RestTestClient client, String name, String arguments) {
		return callTool(client, name, arguments, "", "{}");
	}

	/** Calls a tool as a program that can show questions to the user. */
	protected RestTestClient.ResponseSpec callToolThatAsks(RestTestClient client, String name, String arguments) {
		return callToolThatAsks(client, name, arguments, "");
	}

	/** @param action accept, decline or cancel */
	protected RestTestClient.ResponseSpec answer(RestTestClient client, String name, String arguments, String action,
			String requestState) {
		return callToolThatAsks(client, name, arguments, answerWith(action, requestState));
	}

	/** @param answer the parts of the request that carry the answer, ending with a comma */
	protected RestTestClient.ResponseSpec callToolThatAsks(RestTestClient client, String name, String arguments,
			String answer) {
		return callTool(client, name, arguments, answer, "{\"elicitation\":{\"form\":{}}}");
	}

	/** Sends a yes as a program that cannot show questions to the user. */
	protected RestTestClient.ResponseSpec yesWithoutAsking(RestTestClient client, String name, String arguments,
			String requestState) {
		return callTool(client, name, arguments, answerWith("accept", requestState), "{}");
	}

	private static String answerWith(String action, String requestState) {
		return """
				"inputResponses":{"confirm":{"action":"%s","content":{}}},"requestState":"%s",
				""".formatted(action, requestState);
	}

	private static RestTestClient.ResponseSpec callTool(RestTestClient client, String name, String arguments,
			String answer, String capabilities) {
		return send(client, "tools/call", name,
				"\"name\":\"%s\",\"arguments\":%s,%s".formatted(name, arguments, answer), capabilities);
	}

	/** @return the state to send back with the answer */
	protected String expectQuestion(RestTestClient.ResponseSpec response, String question) {
		AtomicReference<String> state = new AtomicReference<>();
		response.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.result.resultType")
			.isEqualTo("input_required")
			.jsonPath("$.result.inputRequests.confirm.method")
			.isEqualTo("elicitation/create")
			.jsonPath("$.result.inputRequests.confirm.params.message")
			.isEqualTo(question)
			.jsonPath("$.result.requestState")
			.value(String.class, state::set);
		return state.get();
	}

	protected AbstractStringAssert<?> expectText(RestTestClient.ResponseSpec response) {
		return textOf(response, false);
	}

	/** The assistant reads this text, so it can correct itself. */
	protected AbstractStringAssert<?> expectToolError(RestTestClient.ResponseSpec response) {
		return textOf(response, true);
	}

	private static AbstractStringAssert<?> textOf(RestTestClient.ResponseSpec response, boolean isError) {
		AtomicReference<String> text = new AtomicReference<>();
		response.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.result.isError")
			.isEqualTo(isError)
			.jsonPath("$.result.content[0].text")
			.value(String.class, text::set);
		return assertThat(text.get());
	}

	private static RestTestClient.ResponseSpec send(RestTestClient client, String method, String name, String params,
			String capabilities) {
		return client.post().uri("/mcp").contentType(MediaType.APPLICATION_JSON).headers((headers) -> {
			headers.set(HttpHeaders.ACCEPT, "application/json, text/event-stream");
			headers.set("MCP-Protocol-Version", VERSION);
			headers.set("Mcp-Method", method);
			if (name != null) {
				headers.set("Mcp-Name", name);
			}
		}).body("""
				{"jsonrpc":"2.0","id":1,"method":"%s","params":{%s"_meta":{
				  "io.modelcontextprotocol/protocolVersion":"%s",
				  "io.modelcontextprotocol/clientInfo":{"name":"test","version":"1"},
				  "io.modelcontextprotocol/clientCapabilities":%s}}}
				""".formatted(method, params, VERSION, capabilities)).exchange();
	}

}
