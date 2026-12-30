// The limit kind (`noahsaso.bash-timeout.limit`): after how many seconds a bash command given no timeout is stopped. One
// is seeded in Pi and holds everywhere; a place or a session may have its own (`override`), the nearest counts. Data
// only: every facet imports it.

import { admin, editor, int, method, obj, opt, viewer } from "@earendil-works/pi-roam/v1";
import { AgentTools } from "@earendil-works/pi-roam/v1/harness";
import { messages } from "./messages.ts";
import { timeoutPlugin } from "./plugin.ts";

/** The limit before anyone changes it, in seconds. */
export const DEFAULT_SECONDS = 600;

/** A limit in seconds, a day at most; 0: none. */
export const Seconds = int({ min: 0, max: 86_400 });

/** The time limit of bash commands given no timeout. */
export const LimitKind = timeoutPlugin.thing("limit", {
	// No members of its own: it puts the kind among the agents' tools in Settings.
	implements: AgentTools,
	version: 1,
	// As the coding tools: people at Editor make one nearer, agents only at Admin (it changes how agents may work).
	make: { atLeast: { people: editor, agents: admin } },
	override: true,
	state: { seconds: int() },
	methods: { setSeconds: method(obj({ seconds: Seconds })) },
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["seconds"], atLeast: viewer },
		use: { label: messages.message("tickUse"), for: "agents", gives: ["read"], atLeast: viewer },
		edit: {
			label: messages.message("tickEdit"),
			gives: ["read", "setSeconds"],
			atLeast: { people: editor, agents: admin },
		},
	},
	input: obj({ seconds: opt(Seconds) }),
	seed: { name: "Bash timeout", input: {} },
});
