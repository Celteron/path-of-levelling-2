import { ReactNode, useEffect, useState } from "react";
import { useConfirm } from "./useConfirm";
import { TrackerPanel } from "./TrackerPanel";

type GuideStep = GuideDataDto["steps"][number];
type GuideSegment = GuideStep["segments"][number];

// The guide marks steps with icon names; PoL2 shows short text badges instead (no GGG assets).
const ICON_BADGES: Record<string, { label: string; title: string }> = {
	waypoint: { label: "WP", title: "Waypoint" },
	checkpoint: { label: "CP", title: "Checkpoint" },
	portal: { label: "TP", title: "Portal" },
	town: { label: "Town", title: "Town" },
	reward: { label: "★", title: "Permanent reward" },
	skill: { label: "Skill", title: "Skill gem" },
	support: { label: "Sup", title: "Support gem" },
	spirit: { label: "Spirit", title: "Spirit gem" },
	rune: { label: "Rune", title: "Rune" },
	ring: { label: "Ring", title: "Ring" },
	amulet: { label: "Amu", title: "Amulet" },
	flask: { label: "Flask", title: "Flask" },
	charm: { label: "Charm", title: "Charm" },
	jewel: { label: "Jewel", title: "Jewel" },
	exalted: { label: "Exa", title: "Exalted Orb" },
	regal: { label: "Regal", title: "Regal Orb" },
	alchemy: { label: "Alch", title: "Orb of Alchemy" },
	artificer: { label: "Art", title: "Artificer's Orb" },
	jeweller: { label: "Jwl", title: "Jeweller's Orb" },
	gemcutter: { label: "GCP", title: "Gemcutter's Prism" },
};

const MARKED_TEXT: Record<string, string> = { npc: "GuideNpc", reward: "GuideReward" };

function Segment({ segment, after }: { segment: GuideSegment; after?: GuideSegment }) {
	switch (segment.kind) {
		case "text": {
			const marked = after?.kind === "icon" ? MARKED_TEXT[after.icon] : undefined;
			return marked ? <span className={marked}>{segment.text}</span> : segment.text;
		}
		case "icon": {
			if (segment.icon === "npc") return null;
			const badge = ICON_BADGES[segment.icon] ?? { label: segment.icon, title: `Marker ${segment.icon}` };
			return (
				<span className="GuideBadge" title={badge.title} aria-label={badge.title} role="img">
					{badge.label}
				</span>
			);
		}
		case "zone":
			return <span className="GuideZone">{segment.name}</span>;
		case "quest":
			return <span className="GuideQuest">{segment.item}</span>;
		case "boss":
			return <span className="GuideBoss">{segment.name}</span>;
		default: {
			const unhandled: never = segment;
			return unhandled;
		}
	}
}

function Segments({ segments }: { segments: GuideSegment[] }) {
	return segments.map((segment, index) => <Segment key={index} segment={segment} after={segments[index - 1]} />);
}

/** renderNotes(true) gives the notes shown below the steps; without a guide they stand alone */
export function GuideTrackerComponent({ renderNotes }: { renderNotes?: (inGuide: boolean) => ReactNode }) {
	const confirm = useConfirm();
	const [guide, setGuide] = useState<GuideDataDto | null>(null);

	useEffect(() => {
		// The panel remounts whenever it is toggled, so the listener must not outlive it
		const unsubscribe = window.electron.subscribeToGuideUpdates(setGuide);
		window.electron.getGuideState().then(setGuide);
		return unsubscribe;
	}, []);

	if (!guide) return null;
	if (!guide.enabled) return renderNotes?.(false) ?? null;

	const step = (delta: 1 | -1) => window.electron.postGuideStep(delta).then(setGuide);
	const savePrefs = (prefs: GuidePrefsRequest) => window.electron.saveGuidePrefs(prefs).then(setGuide);
	const prefs = { leagueStart: guide.leagueStart, showOptional: guide.showOptional };
	const restart = async () => {
		if (await confirm("Restart the leveling guide from page 1, e.g. for a new character?", "Restart")) {
			window.electron.postGuideReset().then(setGuide);
		}
	};

	return (
		<TrackerPanel
			label="Leveling guide"
			panel="guide"
			toolbar={
				<>
					<button
						className="PanelButton"
						aria-pressed={guide.leagueStart}
						onClick={() => savePrefs({ ...prefs, leagueStart: !guide.leagueStart })}
					>
						League start
					</button>
					<button
						className="PanelButton"
						aria-pressed={guide.showOptional}
						onClick={() => savePrefs({ ...prefs, showOptional: !guide.showOptional })}
					>
						Optional steps
					</button>
					<button className="PanelButton" onClick={restart}>
						Restart guide
					</button>
				</>
			}
		>
			<header className="PanelHeader">
				<span className="PanelTitle">{guide.actName}</span>
				{guide.targetZoneName && <span className="GuideTarget">→ {guide.targetZoneName}</span>}
				<span className="PanelMuted">{`${guide.pageIndex + 1} / ${guide.pageCount}`}</span>
				<button
					className="PanelButton"
					aria-label="Previous page"
					title="Previous page (also by hotkey, see General settings)"
					onClick={() => step(-1)}
				>
					‹
				</button>
				<button
					className="PanelButton"
					aria-label="Next page"
					title="Next page (also by hotkey, see General settings)"
					onClick={() => step(1)}
				>
					›
				</button>
			</header>

			<ol className="GuideSteps">
				{guide.steps.map((guideStep, index) => (
					<li key={index} className={guideStep.optional ? "GuideStep GuideStepOptional" : "GuideStep"}>
						<Segments segments={guideStep.segments} />
						{guideStep.hints.map((hint, hintIndex) => (
							<div key={hintIndex} className="GuideHint">
								<Segments segments={hint} />
							</div>
						))}
					</li>
				))}
			</ol>
			{renderNotes?.(true)}
		</TrackerPanel>
	);
}
