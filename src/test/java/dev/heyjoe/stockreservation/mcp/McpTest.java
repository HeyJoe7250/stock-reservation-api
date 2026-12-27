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
		return send(client, "tools/list", null, "");
	}

	/** @param arguments a JSON object */
	protected RestTestClient.ResponseSpec callTool(RestTestClient client, String name, String arguments) {
		return send(client, "tools/call", name, "\"name\":\"%s\",\"arguments\":%s,".formatted(name, arguments));
	}

	/** The assistant reads this text, so it can correct itself. */
	protected AbstractStringAssert<?> expectToolError(RestTestClient.ResponseSpec response) {
		AtomicReference<String> text = new AtomicReference<>();
		response.expectStatus()
			.isOk()
			.expectBody()
			.jsonPath("$.result.isError")
			.isEqualTo(true)
			.jsonPath("$.result.content[0].text")
			.value(String.class, text::set);
		return assertThat(text.get());
	}

	private static RestTestClient.ResponseSpec send(RestTestClient client, String method, String name, String params) {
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
				  "io.modelcontextprotocol/clientCapabilities":{}}}}
				""".formatted(method, params, VERSION)).exchange();
	}

}
