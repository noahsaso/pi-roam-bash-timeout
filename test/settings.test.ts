// The limit's Settings in a real browser: shown and changed there.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import { owner as machineOwner, openPage, within } from "@earendil-works/pi-roam/v1/testing";
import { LimitKind } from "../contract.ts";
import { piOf, pluginCopy } from "./world.ts";

it("shows the limit in Settings and takes another", { timeout: 20_000 }, async () => {
	const plugin = await pluginCopy();
	const page = await openPage(
		{
			plugins: [plugin],
			as: (server, ctx) => machineOwner(server, ctx),
			viewport: { width: 1200, height: 800, phone: false },
		},
		context,
	);
	const { browser, server } = page;
	try {
		const pi = await piOf(server);
		const { thing } = await server.host.get(OneThing, { kind: LimitKind.name }, context);
		const limit = await until(thing, (id) => id !== "", within("Pi's limit", context));
		await page.open(`/w/${pi}/t/${limit}/-/~settings?app=pi.coding.app`);
		await browser.wait(`document.querySelector('[data-bash-timeout="600"]') !== null`);
		if (process.env.SHOT) await browser.screenshot(process.env.SHOT);
		await browser.click(`[data-bash-timeout] button, button[data-bash-timeout]`);
		await browser.wait(
			`[...document.querySelectorAll('[role="option"], [role^="menuitem"]')].some((one) => one.textContent.includes("20 minutes"))`,
		);
		await browser.evaluate(
			`[...document.querySelectorAll('[role="option"], [role^="menuitem"]')].find((one) => one.textContent.includes("20 minutes")).click()`,
		);
		await browser.wait(`document.querySelector('[data-bash-timeout="1200"]') !== null`);
		assert.deepEqual(browser.errors, []);
	} finally {
		await page.close(context);
		await rm(plugin, { recursive: true, force: true });
	}
});
