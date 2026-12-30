// What the agent reads of bash with a limit: its description and its `timeout` parameter, and how a limit is said.

import assert from "node:assert/strict";
import { it } from "node:test";
import { createCodingTools, type ToolRegistration } from "@earendil-works/pi-roam/v1/worker";
import { limitedBash, spoken } from "../limited-bash.ts";

/** Durable's own bash, wrapped with a limit of `seconds`. */
function wrapped(seconds: number): ToolRegistration {
	const bash = createCodingTools({}).tools?.find(({ name }) => name === "bash") as ToolRegistration | undefined;
	const wrap = limitedBash(seconds);
	assert.ok(bash !== undefined && wrap.kind === "tool");
	return wrap.wrap(bash);
}

it("names the limit in the description and at the parameter", () => {
	const { name, description, parameters } = wrapped(900);
	assert.equal(name, "bash");
	assert.match(
		description,
		/^Execute a bash command .* A command without `timeout` is stopped after 15 minutes \(900 seconds\): .* set a longer `timeout` on the first try/,
	);
	const { timeout } = (parameters as { properties: { timeout: { description: string } } }).properties;
	assert.equal(timeout.description, "Timeout in seconds (optional, default 900)");
	assert.doesNotMatch(JSON.stringify(parameters), /no default/);
});

it("says a limit in minutes where it is whole ones", () => {
	assert.deepEqual([1, 60, 90, 600].map(spoken), ["1 second", "1 minute", "90 seconds", "10 minutes"]);
});
