import { useEffect, useRef, useState } from "react";
import { RndDragCallback, RndResizeCallback } from "react-rnd";
import { OverlayPanel, OverlayPosition } from "../../main/zodSchemas/schemas";

/**
 * Position and size of an overlay window: loaded once on mount, saved after every drag or resize.
 * Returns the position plus the handlers to pass to react-rnd.
 */
export function useOverlayPosition(panel: OverlayPanel) {
	const [position, setPosition] = useState<OverlayPosition>({ x: 0, y: 0, height: "200px", width: "400px" });
	const panelOnMount = useRef(panel);

	useEffect(() => {
		window.electron.getOverlayPosition(panelOnMount.current).then(setPosition);
	}, []);

	const save = (newPosition: OverlayPosition) => {
		setPosition(newPosition);
		window.electron.saveOverlayPosition(panel, newPosition);
	};
	const onDragStop: RndDragCallback = (_, d) => save({ ...position, x: d.x, y: d.y });
	const onResizeStop: RndResizeCallback = (_, __, ref, ___, newPosition) =>
		save({ ...newPosition, height: ref.style.height, width: ref.style.width });

	return { position, onDragStop, onResizeStop };
}
