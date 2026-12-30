// The plugin on a session's worker: bash wrapped with the limit in effect (`limited-bash.ts`), that of the nearest limit
// thing the agents hold. A changed limit wraps it anew, for the next request; a command already running keeps its own.

import { contribute, defineFacet, withTicks } from "@earendil-works/pi-roam/v1";
import { defineExtension, type Extension } from "@earendil-works/pi-roam/v1/worker";
import { againWhen, HarnessPlugins, thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { LimitKind } from "./contract.ts";
import { limitedBash } from "./limited-bash.ts";
import { timeoutPlugin } from "./plugin.ts";

/** No limit: bash as Pi has it. */
const NONE: readonly Extension[] = [];

export default defineFacet((host) => {
	// A writable needs an object that lives as long as the host.
	contribute(host, timeoutPlugin.id("bash"), (own) => {
		const wrapped = own.writable<readonly Extension[]>(NONE);
		let now = 0;
		own.contribute(HarnessPlugins, wrapped);
		thingHarness(own, LimitKind, (things) => {
			const nearest = things.at(-1);
			const limit = nearest === undefined ? undefined : withTicks(nearest.ref, "use")?.seconds;
			const seconds = limit?.value ?? 0;
			if (seconds !== now) {
				now = seconds;
				wrapped.set(
					seconds === 0
						? NONE
						: [defineExtension({ name: timeoutPlugin.id("bash"), wraps: [limitedBash(seconds)] })],
				);
			}
			return limit === undefined ? {} : { again: againWhen([limit], (value) => value) };
		});
	});
});
