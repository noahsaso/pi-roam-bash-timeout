// The texts people read: the kind's title, its ticks' labels and its Settings part. What agents read is English, in
// `limited-bash.ts`.

import { timeoutPlugin } from "./plugin.ts";

export const messages = timeoutPlugin.messages({
	en: {
		kindTitle: "Bash timeout",
		tickRead: "See the time limit",
		tickUse: "Run commands within the time limit",
		tickEdit: "Change the time limit",
		limit: "Stop a command after",
		note: "For commands an agent gives no timeout of its own. One it sets always counts, also a longer one.",
		none: "No limit",
		seconds: (count: number) => (count === 1 ? "1 second" : `${count} seconds`),
		minutes: (count: number) => (count === 1 ? "1 minute" : `${count} minutes`),
	},
	de: {
		kindTitle: "Bash-Zeitlimit",
		tickRead: "Das Zeitlimit sehen",
		tickUse: "Befehle innerhalb des Zeitlimits ausführen",
		tickEdit: "Das Zeitlimit ändern",
		limit: "Befehl beenden nach",
		note: "Für Befehle, denen ein Agent kein eigenes Zeitlimit gibt. Ein eigenes gilt immer, auch ein längeres.",
		none: "Kein Limit",
		seconds: (count: number) => (count === 1 ? "1 Sekunde" : `${count} Sekunden`),
		minutes: (count: number) => (count === 1 ? "1 Minute" : `${count} Minuten`),
	},
});
