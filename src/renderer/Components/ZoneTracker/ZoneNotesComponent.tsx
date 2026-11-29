import { ReactNode, useContext, useEffect, useState } from "react";
import { TrackerPanel } from "../TrackerPanel";
import { OverlayInteractiveContext } from "../overlayInteractive";

type Draft = { request: SaveNoteRequest; label: string };

/**
 * Act and zone notes. Inside the leveling guide they have no window of their own, and the guide
 * already gives the shipped zone tips; otherwise they are a window like the other trackers.
 */
export function ZoneNotesComponent({ inGuide }: { inGuide: boolean }) {
	const interactive = useContext(OverlayInteractiveContext);
	const [zone, setZone] = useState<ZoneDataDto | null>(null);
	// The note being edited in the overlay, bound to its act or zone (and its name) when editing started
	const [draft, setDraft] = useState<Draft | null>(null);
	// With the settings closed the saved note shows; the draft waits for the settings to reopen
	const editing = interactive ? draft : null;

	useEffect(() => {
		// The panel remounts whenever it is toggled, so the listener must not outlive it
		const unsubscribe = window.electron.subscribeToZoneNotesUpdates(setZone);
		window.electron.getZoneState().then(setZone);
		return unsubscribe;
	}, []);

	const selectAct = (actName: string) => window.electron.postActSelected(actName).then(setZone);
	const selectZone = (zoneName: string) =>
		zone && window.electron.postZoneSelected({ zoneSelected: zoneName, actSelected: zone.act }).then(setZone);

	const showZoneNotes = zone && !(inGuide && zone.zoneNotesCoveredByGuide);

	const saveDraft = () =>
		draft &&
		window.electron.saveNoteFromOverlay(draft.request).then((updated) => {
			setZone(updated);
			setDraft(null);
		});

	const noteEditor = (note: Draft) => (
		<textarea
			className="PanelNoteEditor"
			aria-label={`Note for ${note.label}`}
			value={note.request.notes}
			autoFocus
			onChange={(event) => setDraft({ ...note, request: { ...note.request, notes: event.target.value } })}
		/>
	);

	const editButtons = (kind: "act" | "zone", request: SaveNoteRequest, label: string) => {
		if (!interactive) return null;
		if (draft?.request.kind === kind)
			return (
				<>
					<button className="PanelButton PanelButtonSmall" aria-label="Save note" onClick={saveDraft}>
						Save
					</button>
					<button className="PanelButton PanelButtonSmall" onClick={() => setDraft(null)}>
						Cancel
					</button>
				</>
			);
		// One note at a time, so switching can't drop the text typed so far
		if (draft) return null;
		return (
			<button
				className="PanelButton PanelButtonSmall"
				aria-label={`Edit ${kind} note`}
				onClick={() => setDraft({ request, label })}
			>
				Edit
			</button>
		);
	};

	// The dropdowns can only be used while the settings are open; while playing a heading takes less room
	const header = (kind: "act" | "zone", choice: ReactNode, request: SaveNoteRequest, label: string) => (
		<div className="PanelNotesHeader">
			{interactive ? choice : <h4 className="PanelNotesHeading">{label}</h4>}
			{editButtons(kind, request, label)}
		</div>
	);

	const notes = zone && (
		<>
			{header(
				"act",
				<select
					className="PanelSelect"
					aria-label="Act"
					value={zone.act}
					onChange={(event) => selectAct(event.target.value)}
				>
					{zone.allActs.map((act) => (
						<option key={act} value={act}>
							{act}
						</option>
					))}
				</select>,
				{ kind: "act", actName: zone.act, notes: zone.actNotes },
				zone.act,
			)}
			{editing?.request.kind === "act" ? noteEditor(editing) : <p className="PanelNotes">{zone.actNotes}</p>}
			{header(
				"zone",
				<select
					className="PanelSelect"
					aria-label="Zone"
					value={zone.zone}
					onChange={(event) => selectZone(event.target.value)}
				>
					{zone.allZonesInAct.map((zoneName) => (
						<option key={zoneName} value={zoneName}>
							{zoneName}
						</option>
					))}
				</select>,
				{ kind: "zone", zoneCode: zone.zoneCode, notes: zone.zoneNotes },
				zone.zone,
			)}
			{editing?.request.kind === "zone"
				? noteEditor(editing)
				: showZoneNotes && <p className="PanelNotes">{zone.zoneNotes}</p>}
		</>
	);

	if (inGuide) {
		return (
			<section className="GuideNotes" aria-label="Act and zone notes">
				{notes}
			</section>
		);
	}

	return (
		<TrackerPanel
			label="Act and zone notes"
			loadPosition={window.electron.getZoneOverlayPositionSettings}
			savePosition={window.electron.saveZoneOverlayPositionSettings}
		>
			{notes}
		</TrackerPanel>
	);
}
