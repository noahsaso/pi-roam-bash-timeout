// The limit end to end on a real Pi Roam server with real workers: what a command without a timeout gets, for a main
// agent, a subagent and a script; a timeout of the call's own; the limit changed, and one of a session's own.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { owner as machineOwner, TEST_MODEL_PROVIDER, testServer } from "@earendil-works/pi-roam/v1/testing";
import {
	bash,
	limitPi,
	limitSession,
	newSession,
	piOf,
	pluginCopy,
	saidOf,
	say,
	script,
	sessionsAnswer,
	spawning,
	threadNamed,
	type World,
} from "./world.ts";

let world: World;
let plugin: string;
let folder: string;

beforeEach(async () => {
	plugin = await pluginCopy();
	folder = await mkdtemp(join(tmpdir(), "bash-timeout-case-"));
	const t = await testServer({ plugins: [plugin, TEST_MODEL_PROVIDER] }, context);
	world = { t, owner: await machineOwner(t, context), pi: await piOf(t) };
});

afterEach(async () => {
	const errors = world.t.errors;
	await world.t.close(context);
	await rm(plugin, { recursive: true, force: true });
	await rm(folder, { recursive: true, force: true });
	assert.deepEqual(errors, []);
});

const DEFAULT = "Command timed out after 1 seconds. That is the default limit of 1 second, as the call set no timeout.";

/** Waits until process `pid` is gone. */
async function gone(pid: number): Promise<void> {
	for (let tries = 0; tries < 100; tries++) {
		try {
			process.kill(pid, 0);
		} catch {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, 20));
	}
	assert.fail(`process ${pid} still runs`);
}

it("stops a command given no timeout, with what it started, and says why; its output so far stays", async () => {
	await limitPi(world, 1);
	// The command, and one below it that it waits for.
	const command = `cd ${folder}; echo $$ > shell; sleep 300 & echo $! > child; echo before the hang; wait`;
	await sessionsAnswer(world, [bash({ command }), "It hung."]);
	const session = await newSession(world, "Desk");
	await say(world, session, "Run it");
	await saidOf(world, session, "It hung.");
	const said = await saidOf(world, session, DEFAULT);
	assert.match(said, /before the hang/);
	for (const name of ["shell", "child"]) await gone(Number(await readFile(join(folder, name), "utf8")));
});

it("leaves a call its own timeout, a longer one and a shorter one", async () => {
	await limitPi(world, 1);
	await sessionsAnswer(world, [
		bash({ command: "sleep 2; echo came through", timeout: 60 }),
		"Took its time.",
		bash({ command: "sleep 300", timeout: 0.5 }),
		"Stopped.",
	]);
	const session = await newSession(world, "Desk");
	await say(world, session, "Run the long one");
	const long = await saidOf(world, session, "Took its time.");
	assert.match(long, /came through/);
	assert.doesNotMatch(long, /timed out/);
	await say(world, session, "Run the short one");
	const short = await saidOf(world, session, "Stopped.");
	assert.match(short, /Command timed out after 0\.5 seconds/);
	assert.doesNotMatch(short, /default limit/);
});

it("holds for a script's commands and a subagent's", async () => {
	await limitPi(world, 1);
	const caught = script(
		`return await tools.bash({ command: "sleep 300" }).catch((error) => "caught: " + error.message);`,
	);
	const reviewer = await spawning(world, "reviewer", [bash({ command: "sleep 300" }), "The thread goes on."]);
	await sessionsAnswer(world, [caught, reviewer, "Both are on it.", ...Array.from({ length: 4 }, () => "Noted.")]);
	const session = await newSession(world, "Desk");
	await say(world, session, "Run it");
	await saidOf(world, session, `caught: ${DEFAULT}`);
	const thread = await threadNamed(world, session, "reviewer");
	await saidOf(world, session, "The thread goes on.", thread);
	await saidOf(world, session, DEFAULT, thread);
});

it("takes a changed limit at the next command, and a session's own over Pi's", async () => {
	await sessionsAnswer(world, [
		bash({ command: "sleep 2; echo as it comes" }),
		"First.",
		bash({ command: "sleep 300" }),
		"Second.",
		bash({ command: "sleep 2; echo none here" }),
		"Third.",
	]);
	const session = await newSession(world, "Desk");
	await say(world, session, "With the limit as it comes");
	assert.match(await saidOf(world, session, "First."), /as it comes/);
	await limitPi(world, 1);
	await say(world, session, "With a second");
	assert.match(await saidOf(world, session, "Second."), /default limit of 1 second/);
	await limitSession(world, session, 0);
	await say(world, session, "With none in this session");
	assert.match(await saidOf(world, session, "Third."), /none here/);
});
