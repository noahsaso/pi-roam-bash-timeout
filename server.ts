// The limit kind on the server: its seconds, a value per thing that the base stores and retires with the thing.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { DEFAULT_SECONDS, LimitKind, Seconds } from "./contract.ts";
import { timeoutPlugin } from "./plugin.ts";

/** A limit's seconds. */
const Limit = timeoutPlugin.thingValue(LimitKind, "seconds", { version: 1, schema: Seconds, empty: DEFAULT_SECONDS });

export default defineFacet((host) => {
	thingServer(host, LimitKind, {
		values: [Limit],
		implement: ({ thing, self }) => {
			const limit = Limit.at(self, thing);
			return {
				seconds: () => limit.value,
				setSeconds: async ({ seconds }, ctx) => {
					await limit.update(() => seconds, ctx);
					return null;
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			await Limit.start(thing, input.seconds ?? DEFAULT_SECONDS, ctx);
		},
	});
});
