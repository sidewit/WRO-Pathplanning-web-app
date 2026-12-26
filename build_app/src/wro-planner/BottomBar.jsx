import React from "react";
import { IconChevronLeft, IconChevronRight, IconTarget } from "./icons";
import PlaybackScrubber from "./PlaybackScrubber";

/** Debajo del tapete: añadir elementos, reproducción y zoom. */
const BottomBar = ({
    onAddObstacle, onAddMission,
    isRunning, isPaused, playbackPhase = "idle",
    pauseResume, onStepPrev, onStepNext, onReturnToStart,
    canStepPrev = false, canStepNext = false, canReturnToStart = false,
    scrubberValue = 0, scrubberMax = 0, onScrubberChange, scrubberDisabled = true,
    currentWaypointLabel = null,
    playbackSpeed, setPlaybackSpeed,
    zoom, onZoomIn, onZoomOut, onZoomReset
}) => {
    const transportActive = isRunning || playbackPhase === "finished" || playbackPhase === "paused" || playbackPhase === "scrubbing";
    const pauseEnabled = isRunning || playbackPhase === "paused" || playbackPhase === "scrubbing";
    const resetEnabled = canReturnToStart || transportActive;

    return (
        <div className="sl-bottom">
            <div className="sl-group" role="group" aria-label="Añadir al tapete">
                <span className="sl-label">Añadir al<br />tapete</span>
                <button type="button" className="sl-add" onClick={onAddObstacle}>
                    <span className="sl-add__obstacle" />Obstáculo
                </button>
                <button type="button" className="sl-add" onClick={onAddMission}>
                    <span className="sl-add__mission" />Marca de misión
                </button>
            </div>

            <div className="sl-panel" role="group" aria-label="Reproducción">
                <button type="button" className="sl-icon" onClick={onStepPrev} disabled={!canStepPrev} title="Punto anterior" aria-label="Punto anterior">
                    <IconChevronLeft style={{ width: 16, height: 16 }} />
                </button>
                <button type="button" className="sl-icon" onClick={pauseResume} disabled={!pauseEnabled} title={isPaused ? "Reanudar" : "Pausar"} aria-label="Pausar o reanudar">
                    {isPaused || playbackPhase === "paused" || playbackPhase === "scrubbing" ? "▶" : "II"}
                </button>
                <button type="button" className="sl-icon" onClick={onStepNext} disabled={!canStepNext} title="Punto siguiente" aria-label="Punto siguiente">
                    <IconChevronRight style={{ width: 16, height: 16 }} />
                </button>
                <button type="button" className="sl-icon" onClick={onReturnToStart} disabled={!resetEnabled} title="Volver al inicio / Detener" aria-label="Volver al inicio">
                    ■
                </button>
                <span className="sl-label">Punto</span>
                <PlaybackScrubber
                    value={scrubberValue}
                    max={scrubberMax}
                    onChange={onScrubberChange}
                    disabled={scrubberDisabled}
                    currentWaypointLabel={currentWaypointLabel}
                    variant="toolbar"
                />
                <span className="sl-label">Velocidad</span>
                <input className="sl-range" type="range" min="1" max="5" step="0.5" value={playbackSpeed} onChange={e => setPlaybackSpeed(parseFloat(e.target.value))} aria-label="Velocidad" />
                <span className="sl-value">{playbackSpeed}x</span>
            </div>

            <div className="sl-panel" role="group" aria-label="Zoom">
                <button type="button" className="sl-icon" onClick={onZoomOut} aria-label="Alejar">−</button>
                <span className="sl-value">{Math.round(zoom * 100)}%</span>
                <button type="button" className="sl-icon" onClick={onZoomIn} aria-label="Acercar">+</button>
                <button type="button" className="sl-icon" onClick={onZoomReset} title="Resetear vista" aria-label="Resetear vista">
                    <IconTarget style={{ width: 14, height: 14 }} />
                </button>
            </div>
        </div>
    );
};

export default BottomBar;
