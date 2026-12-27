import React from "react";
import { IconChevronLeft, IconChevronRight, IconRuler } from "./icons";
import PlayButtons from "./PlayButtons";
import PlaybackScrubber from "./PlaybackScrubber";

/** Fila discreta bajo las herramientas: reproducción y regla. */
const BottomBar = ({
    startMission, startMissionReverse, startSection, startSectionReverse,
    rulerActive, onToggleRuler,
    isRunning, isPaused, playbackPhase = "idle",
    pauseResume, onStepPrev, onStepNext, onReturnToStart,
    canStepPrev = false, canStepNext = false, canReturnToStart = false,
    scrubberValue = 0, scrubberMax = 0, onScrubberChange, scrubberDisabled = true,
    currentWaypointLabel = null,
    playbackSpeed, setPlaybackSpeed
}) => {
    const transportActive = isRunning || playbackPhase === "finished" || playbackPhase === "paused" || playbackPhase === "scrubbing";
    const pauseEnabled = isRunning || playbackPhase === "paused" || playbackPhase === "scrubbing";
    const resetEnabled = canReturnToStart || transportActive;

    return (
        <div className="sl-bottom">
            <div className="sl-play" data-tour="reproducir" role="group" aria-label="Reproducción">
                <PlayButtons startMission={startMission} startMissionReverse={startMissionReverse} startSection={startSection} startSectionReverse={startSectionReverse} />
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

            <span className="sl-divider" />
            <button type="button" className={`sl-btn sl-btn--quiet${rulerActive ? ' sl-btn--on' : ''}`} onClick={onToggleRuler} aria-pressed={rulerActive}>
                <IconRuler style={{ width: 16, height: 16 }} />Regla
            </button>
        </div>
    );
};

export default BottomBar;
