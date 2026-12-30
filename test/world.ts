// What the end-to-end tests share: a copy of the plugin a test server loads, sessions whose agents answer a script on a
// faux model, a session's transcript, and the limit things.

import { cp, mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	idOf,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	AgentConversation,
	AgentKind,
	SessionDefaultsKind,
	SessionWorkspace,
} from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	type PagePerson,
	type TestServer,
	testModelProvider,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView, EntryRecord } from "@earendil-works/pi-roam/v1/web";
import { LimitKind } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/**
 * The plugin's own files in a folder of their own: the repository can't be a test server's plugin, as Pi Roam's
 * built-in plugins under its `node_modules` would lie inside it.
 */
export async function pluginCopy(): Promise<string> {
	const copy = await mkdtemp(join(tmpdir(), "bash-timeout-plugin-"));
	for (const name of await readdir(ROOT))
		if (/\.(ts|tsx|css|json|md)$/.test(name) && name !== "package-lock.json")
			await cp(join(ROOT, name), join(copy, name));
	return copy;
}

/** A code mode answer running `code`. */
export function script(code: string): string {
	return callAnswer("codemode", { code });
}

/** A test's server, its owner and its Pi. */
export type World = { readonly t: TestServer; readonly owner: PagePerson; readonly pi: WorkspaceId };

/** The Pi's root place. */
export function piOf(t: TestServer): Promise<WorkspaceId> {
	return t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
}

/** Runs `fn` as the owner, over a link signed in as them. */
export async function asOwner<T>({ t, owner }: World, fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return (await t.client(owner, context)).root(fn, context);
}

/** New sessions in Pi start on a faux model answering `answers`. */
export async function sessionsAnswer(world: World, answers: readonly string[]): Promise<void> {
	const { t, owner, pi } = world;
	const provider = await testModelProvider(t, { workspace: pi, by: owner, script: answers }, context);
	const defaults = await until(
		(await t.host.get(OneThing, { kind: SessionDefaultsKind.name }, context)).thing,
		(id) => id !== "",
		within("Pi's session defaults", context),
	);
	await asOwner(world, async (ctx) => {
		const at = { workspace: pi, thing: ids.thing(defaults, SessionDefaultsKind) };
		const ref = await ctx.get(SessionDefaultsKind.contract, at);
		await withTicks(ref, "edit")!.setFields(
			{ model: { provider, model: ids.model("faux-1"), thinking: "off" } },
			ctx,
		);
	});
}

/** A code mode answer starting subagent `name` on a faux model of its own that answers `answers`. */
export async function spawning(world: World, name: string, answers: readonly string[], more = ""): Promise<string> {
	const { t, owner, pi } = world;
	const made = { workspace: pi, by: owner, script: answers, name: `Faux ${name}` };
	const model = { provider: await testModelProvider(t, made, context), model: "faux-1", thinking: "off" };
	const args = JSON.stringify({ name, task: "Wait for it", model });
	return script(`const thread = await tools.pi__subagents__tools__spawn(${args});\n${more}\nreturn thread;`);
}

/** A new session in Pi, made by the owner. */
export function newSession({ t, owner, pi }: World, name: string): Promise<SessionId> {
	return t.host.root(async (ctx) => {
		const { workspace } = await makeWorkspace(
			await ctx.get(Things, {}),
			SessionWorkspace,
			{ workspace: pi, name, input: {}, by: { kind: "person", person: owner.person } },
			ctx,
		);
		return sessionOf(workspace);
	}, context);
}

/** Session `session` as the workspace it is, by the same id. */
export function placeOf(session: SessionId): WorkspaceId {
	return session as unknown as WorkspaceId;
}

/** Session `session`'s agent thing. */
async function agentOf(session: SessionId, ctx: Ctx<PiRoamPrincipal>) {
	const things = await ctx.get(ThingsList, { workspace: placeOf(session), kind: AgentKind.name, from: "" });
	const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent's row", ctx))).rows;
	return ctx.get(AgentKind.contract, { workspace: placeOf(session), thing: idOf(AgentKind, row!)! });
}

/** The conversation of session `session`'s subagent named `name`, archived or not. */
export function threadNamed(world: World, session: SessionId, name: string): Promise<ConversationKey> {
	return asOwner(world, async (ctx) => {
		const agent = withTicks(await agentOf(session, ctx), "read")!;
		const { rows } = await until(
			agent.subagents,
			(list) => list.rows.some((row) => row.name === name),
			within(`subagent ${name}`, ctx),
		);
		return rows.find((row) => row.name === name)!.conversation;
	});
}

/** Conversation `conversation` of session `session`; left out: its main one. */
async function feedOf(session: SessionId, conversation: ConversationKey | undefined, ctx: Ctx<PiRoamPrincipal>) {
	if (conversation !== undefined) return ctx.get(AgentConversation, { session, conversation });
	const agent = await agentOf(session, ctx);
	const main = (await until(agent.main, (key) => key !== null, within("the agent's main", ctx)))!;
	return ctx.get(AgentConversation, { session, conversation: main });
}

/** Sends `text` to session `session`'s agent as the owner. */
export function say(world: World, session: SessionId, text: string): Promise<void> {
	return asOwner(world, async (ctx) => {
		const feed = await feedOf(session, undefined, ctx);
		await withTicks(feed, "send")!.submit({ parts: [text], whenBusy: "followUp", requestId: uuidv7() }, ctx);
	});
}

/** The entries of session `session`'s main conversation (or `conversation`) once `test` holds of them. */
export function entriesOf(
	world: World,
	session: SessionId,
	test: (entries: readonly EntryRecord[]) => boolean,
	what: string,
	conversation?: ConversationKey,
): Promise<readonly EntryRecord[]> {
	return asOwner(world, async (ctx) => {
		const view = (await until(
			withTicks(await feedOf(session, conversation, ctx), "read")!.view,
			(value) => test((value as ConversationView | null)?.entries ?? []),
			within(what, ctx),
		)) as ConversationView | null;
		return view?.entries ?? [];
	});
}

/** Session `session`'s conversation as one text, once it says `words`. */
export async function saidOf(
	world: World,
	session: SessionId,
	words: string,
	conversation?: ConversationKey,
): Promise<string> {
	const text = (entries: readonly EntryRecord[]) => JSON.stringify(entries).replaceAll("\\", "");
	return text(await entriesOf(world, session, (entries) => text(entries).includes(words), words, conversation));
}

/** A model's own call of bash with `args`. */
export function bash(args: { readonly command: string; readonly timeout?: number }): string {
	return callAnswer("bash", args);
}

/** Pi's own limit set to `seconds`, as the owner. */
export async function limitPi(world: World, seconds: number): Promise<void> {
	const seeded = await until(
		(await world.t.host.get(OneThing, { kind: LimitKind.name }, context)).thing,
		(id) => id !== "",
		within("Pi's limit", context),
	);
	await asOwner(world, async (ctx) => {
		const ref = await ctx.get(LimitKind.contract, { workspace: world.pi, thing: ids.thing(seeded, LimitKind) });
		await withTicks(ref, "edit")!.setSeconds({ seconds }, ctx);
	});
}

/** A limit of `seconds` for session `session` alone, made as the owner. */
export function limitSession(world: World, session: SessionId, seconds: number): Promise<void> {
	return asOwner(world, async (ctx) => {
		const place = withTicks(await ctx.get(Workspace, { workspace: placeOf(session) }), "make")!;
		await place.makeThing({ kind: LimitKind.name, name: "Bash timeout", input: { seconds } }, ctx);
	});
}
