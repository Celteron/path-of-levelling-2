import { ChangeEvent, ReactNode, useState } from "react";
import { BUILD_NAME_MAX_LENGTH, parseBuildName } from "../../../main/buildName";
import { useConfirm } from "../useConfirm";

const ADD_BUILD = "__add__";

// main changes the build, the page reloads its own state after
export function BuildPicker({
	selectedBuild,
	allBuildNames,
	disabled = false,
	confirmLeave,
	reload,
	children,
}: {
	selectedBuild: string;
	allBuildNames: string[];
	disabled?: boolean;
	confirmLeave: () => Promise<boolean>;
	reload: () => Promise<void>;
	children?: ReactNode;
}) {
	const [addingBuild, setAddingBuild] = useState(false);
	const [newBuildName, setNewBuildName] = useState("");
	const confirm = useConfirm();

	const parsedNewBuildName = parseBuildName(newBuildName);
	const canAddBuild = parsedNewBuildName !== undefined && !allBuildNames.includes(parsedNewBuildName);

	const handleSelect = async (event: ChangeEvent<HTMLSelectElement>) => {
		// Read before awaiting: React resets the controlled select to the current build meanwhile
		const value = event.target.value;
		if (!(await confirmLeave())) return;
		if (value === ADD_BUILD) {
			setAddingBuild(true);
			setNewBuildName("");
		} else {
			setAddingBuild(false);
			window.electron.selectBuild(value).then(reload);
		}
	};

	const handleAdd = () => {
		if (parsedNewBuildName === undefined || !canAddBuild) return;
		window.electron
			.addBuild(parsedNewBuildName)
			.then(reload)
			.then(() => {
				setAddingBuild(false);
				setNewBuildName("");
			});
	};

	const handleDelete = async () => {
		if (selectedBuild && (await confirm(`Delete build "${selectedBuild}"? This cannot be undone.`, "Delete"))) {
			window.electron.deleteBuild(selectedBuild).then(reload);
		}
	};

	return (
		<>
			<div className="BuildPickerRow">
				<label htmlFor="build-select">Select Build:</label>
				<select
					id="build-select"
					value={addingBuild ? ADD_BUILD : selectedBuild}
					onChange={handleSelect}
					disabled={disabled}
					className="BuildPickerSelect"
				>
					{allBuildNames.map((buildName) => (
						<option key={buildName} value={buildName}>
							{buildName}
						</option>
					))}
					<option value={ADD_BUILD}>Add build...</option>
				</select>
				{/* Default is the fallback of every other build and cannot be deleted */}
				{!addingBuild && selectedBuild !== "Default" && (
					<button
						type="button"
						className="BuildPickerDeleteButton"
						onClick={handleDelete}
						disabled={disabled}
						title="Delete current build"
					>
						Delete Build
					</button>
				)}
			</div>
			{!addingBuild && children}
			{addingBuild && (
				<form
					onSubmit={(event) => {
						event.preventDefault();
						handleAdd();
					}}
				>
					<input
						type="text"
						aria-label="New build name"
						value={newBuildName}
						onChange={(event) => setNewBuildName(event.target.value)}
						placeholder="Enter new build name"
						maxLength={BUILD_NAME_MAX_LENGTH}
					/>
					<button disabled={!canAddBuild}>Create</button>
				</form>
			)}
		</>
	);
}
