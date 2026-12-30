// bash with a time limit of its own: a call without `timeout` gets the limit, one with it is left as it is. The tool is
// Durable's, wrapped (`wrapTool`), so every call goes through it: a main agent's, a subagent's and a script's. What it
// does at a timeout stays Durable's: the command's process group is killed, the output so far is the result's.

import type { ToolRegistration, Wrap } from "@earendil-works/pi-roam/v1/worker";

/** What Durable's bash says of a call without a timeout, in its `timeout` parameter. */
const NO_DEFAULT = "no default timeout";

/** Durable's error for a command stopped at its timeout; Pi Roam's card knows it by these first words. */
const TIMED_OUT = /^Command timed out after \d+ seconds/;

/** `seconds` as the agent reads it. */
export function spoken(seconds: number): string {
	const [count, unit] = seconds % 60 === 0 ? [seconds / 60, "minute"] : [seconds, "second"];
	return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** Wraps bash with a limit of `seconds`, more than 0, for calls that set none. */
export function limitedBash(seconds: number): Wrap {
	return { kind: "tool", tool: "bash", wrap: (tool) => limited(tool, seconds) };
}

function limited(tool: ToolRegistration, seconds: number): ToolRegistration {
	return {
		...tool,
		description:
			`${tool.description} A command without \`timeout\` is stopped after ${spoken(seconds)} (${seconds} seconds): if it may ` +
			"take longer (a build, a full test run, a download), set a longer `timeout` on the first try. Don't run servers or " +
			"watchers in the foreground.",
		parameters: describedTimeout(tool.parameters, seconds),
		execute: async (given, api, context) => {
			// Checked against the tool's own parameters, an object's.
			const args = given as { readonly timeout?: number };
			// Any timeout given stands, also one Durable refuses: its error says why.
			if (args.timeout !== undefined) return tool.execute(given, api, context);
			try {
				return await tool.execute({ ...args, timeout: seconds }, api, context);
			} catch (error) {
				if (!(error instanceof Error) || !TIMED_OUT.test(error.message)) throw error;
				throw new Error(
					`${error.message.replace(/\.$/, "")}. That is the default limit of ${spoken(seconds)}, as the call set no ` +
						"timeout. If the command hung, find out why before running it again; if it needs longer, set `timeout`.",
					{ cause: error },
				);
			}
		},
	};
}

/** The tool's `parameters` with the default named where they say there is none; as they are should they say it otherwise. */
function describedTimeout<P extends object>(parameters: P, seconds: number): P {
	const { properties } = parameters as { properties?: { timeout?: { description?: string } } };
	const said = properties?.timeout?.description;
	if (said === undefined || !said.includes(NO_DEFAULT)) return parameters;
	const timeout = { ...properties?.timeout, description: said.replace(NO_DEFAULT, `default ${seconds}`) };
	return { ...parameters, properties: { ...properties, timeout } };
}
