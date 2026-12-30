// The limit's Settings part and its make form (Override here): one row to pick the time from.

import { Stack } from "@earendil-works/elanor-react";
import {
	ErrorLine,
	type MakeProps,
	RowList,
	RowNote,
	type ThingSettingsProps,
	useAction,
	useMakeState,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { LimitRow } from "@earendil-works/pi-roam/v1/web/harness";
import { useState } from "react";
import { DEFAULT_SECONDS, type LimitKind } from "./contract.ts";
import { messages } from "./messages.ts";

/** The limits offered, in seconds, and none last. */
const PRESETS = [120, 300, 600, 900, 1_200, 1_800, 3_600, 0] as const;

/** What the Settings part reads. */
export const SETTINGS_READ = ["seconds"] as const;

type RowProps = {
	readonly seconds: number;
	readonly pending?: boolean;
	readonly onPick?: (seconds: number) => void;
};

function SecondsRow({ seconds, pending, onPick }: RowProps) {
	const { t } = useMessages(messages);
	const format = (value: number) => {
		if (value === 0) return t("none");
		return value % 60 === 0 ? t("minutes", value / 60) : t("seconds", value);
	};
	return (
		<>
			<RowList>
				<LimitRow
					data={{ "data-bash-timeout": String(seconds) }}
					format={format}
					label={t("limit")}
					onPick={onPick}
					pending={pending}
					presets={PRESETS}
					value={seconds}
				/>
			</RowList>
			<RowNote>{t("note")}</RowNote>
		</>
	);
}

/** The limit, changed by who may edit it, unless the screen shows it from above (`readOnly`). */
export function LimitSettings({ held, readOnly }: ThingSettingsProps<typeof LimitKind, typeof SETTINGS_READ>) {
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	return (
		<Stack gap="xxSmall">
			<SecondsRow
				onPick={
					edit === undefined ? undefined : (seconds) => action.run((ctx) => edit.setSeconds({ seconds }, ctx))
				}
				pending={action.pending}
				seconds={held.data.seconds}
			/>
			<ErrorLine text={action.error} />
		</Stack>
	);
}

/** A limit of a place's own, 15 minutes until another is picked. */
export function LimitMake({ blocked, onState }: MakeProps<{ readonly seconds?: number }>) {
	const [seconds, setSeconds] = useState<number>(DEFAULT_SECONDS);
	useMakeState(onState, () => ({ kind: "ready", input: { seconds } }), [seconds]);
	return <SecondsRow onPick={setSeconds} pending={blocked} seconds={seconds} />;
}
