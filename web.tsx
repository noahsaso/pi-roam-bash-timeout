// The plugin on the page: the limit's Settings part and make form, and the plugin's texts.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { TerminalIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { LimitKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { LimitMake, LimitSettings, SETTINGS_READ } from "./settings.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, LimitKind, {
		title: messages.message("kindTitle"),
		icon: TerminalIcon,
		views: [],
		configuration: true,
		make: { component: LimitMake },
		settings: { component: LimitSettings, read: SETTINGS_READ },
	});
	self.contribute(Translations, messages.translations);
});
