import React, { useState, useEffect } from "react";
import { GemSetup } from "../../../main/zodSchemas/schemas";
import { BuildPicker } from "./BuildPicker";
import { useConfirmDiscardUnsavedChanges, useUnsavedChanges } from "./unsavedChanges";

export function GemSettingsComponent({
	onUnsavedChangesChange,
}: {
	onUnsavedChangesChange?: (hasUnsavedChanges: boolean) => void;
}) {
	const [selectedBuild, setSelectedBuild] = useState("");
	const [allBuildNames, setAllBuildNames] = useState<string[]>([]);

	const [allGemSetups, setallGemSetups] = useState<GemSetup[]>([]);
	const [editableGemSetups, setEditableGemSetups] = useState<GemSetup[]>([]);
	const [pobInput, setPobInput] = useState("");
	const [pobImportError, setPobImportError] = useState("");
	// The result replaces the editor of the selected build, so the build must not change meanwhile
	const [importingPob, setImportingPob] = useState(false);
	// allGemSetups is the last state loaded from/saved to main
	const confirmDiscard = useConfirmDiscardUnsavedChanges();
	const hasUnsavedChanges = useUnsavedChanges(allGemSetups, editableGemSetups, onUnsavedChangesChange);

	const loadState = (state: GemSettingsDto) => {
		setSelectedBuild(state.buildName);
		setAllBuildNames(state.allBuildNames);
		setallGemSetups(state.allGemSetups);
		setEditableGemSetups(state.allGemSetups.map((setup) => ({ ...setup, gemLinks: [...setup.gemLinks] })));
	};

	// Get initial state for gem dropdown
	useEffect(() => {
		window.electron.getGemSettingsState().then((response) => {
			if (!response.allBuildNames.includes(response.buildName)) {
				response.buildName = "Default";
			}

			loadState(response);
		});
	}, []);

	// Save handler for the banner button
	const handleSaveBuild = () => {
		const response = {
			buildName: selectedBuild,
			allGemSetups: editableGemSetups,
		};

		// Send updated gem setups and reload
		window.electron.saveGemSetupsForBuild(response).then(loadState);
	};

	// Handle edits to level
	const pobImportErrors: Record<"invalidInput" | "downloadFailed" | "noPoe2Gems", string> = {
		invalidInput: "Paste a PoB export code or a pobb.in/pastebin link.",
		downloadFailed: "Could not download the build. Check the link and your connection.",
		noPoe2Gems: "No PoE2 skill sets with gems found in this build.",
	};

	/** Replaces the editor content with the imported setups, the user saves them explicitly */
	const handleImportPob = () => {
		setImportingPob(true);
		window.electron
			.postImportPob(pobInput)
			.finally(() => setImportingPob(false))
			.then((result) => {
				if (!result.ok) {
					setPobImportError(pobImportErrors[result.error]);
					return;
				}
				setEditableGemSetups(result.gemSetups);
				setPobImportError("");
				setPobInput("");
			});
	};

	const handleLevelChange = (index: number, value: number) => {
		const newSetups = editableGemSetups.map((setup, i) => (i === index ? { ...setup, level: value } : setup));
		setEditableGemSetups(newSetups);
	};

	// Handle edits to gemLinks
	const handleGemLinksChange = (index: number, value: string) => {
		const linksArray = value.split("\n");
		const newSetups = editableGemSetups.map((setup, i) =>
			i === index ? { ...setup, gemLinks: linksArray } : setup,
		);
		setEditableGemSetups(newSetups);
	};

	return (
		<div className="GemSettingsComponent">
			<h3>Gems Settings</h3>
			<BuildPicker
				selectedBuild={selectedBuild}
				allBuildNames={allBuildNames}
				disabled={importingPob}
				confirmLeave={() => confirmDiscard(hasUnsavedChanges)}
				reload={() => window.electron.getGemSettingsState().then(loadState)}
			>
				<div className="GemSettingsBuildRow">
					<input
						type="text"
						value={pobInput}
						onChange={(e) => setPobInput(e.target.value)}
						placeholder="Paste PoB code or pobb.in link"
						aria-label="PoB export code or pobb.in/pastebin link"
						className="GemSettingsPobImportInput"
					/>
					<button onClick={handleImportPob} disabled={importingPob || !pobInput.trim()}>
						{importingPob ? "Importing…" : "Import from PoB"}
					</button>
				</div>
			</BuildPicker>
			{pobImportError && (
				<div role="alert" className="GemSettingsPobImportError">
					{pobImportError}
				</div>
			)}
			<div className="GemSettingsBlocksContainer">
				{editableGemSetups.map((setup, idx) => (
					<div key={idx} className="GemSettingsBlock">
						<label>
							Level:&nbsp;
							<input
								type="number"
								value={setup.level}
								onChange={(e) => handleLevelChange(idx, Number(e.target.value))}
								className="GemSettingsLevelInput"
							/>
						</label>
						<textarea
							aria-label="Gem links"
							value={setup.gemLinks.join("\n")}
							onChange={(e) => handleGemLinksChange(idx, e.target.value)}
							rows={setup.gemLinks.length || 2}
							className="GemSettingsLinksTextarea"
						/>
						<button
							className="GemSettingsRemoveBlockButton"
							onClick={() => {
								setEditableGemSetups(editableGemSetups.filter((_, i) => i !== idx));
							}}
							title="Remove block"
						>
							&times;
						</button>
					</div>
				))}
				<button
					className="GemSettingsAddBlockButton"
					onClick={() => {
						const lastLevel =
							editableGemSetups.length > 0 ? editableGemSetups[editableGemSetups.length - 1].level : 0;
						setEditableGemSetups([
							...editableGemSetups,
							{ level: lastLevel + 1, gemLinks: [], gemSources: [] },
						]);
					}}
				>
					+ Add Gem Setup
				</button>
			</div>
			<div className="GemSettingsBanner">
				<button className="GemSettingsSaveButton" onClick={handleSaveBuild}>
					Save
				</button>
			</div>
		</div>
	);
}
