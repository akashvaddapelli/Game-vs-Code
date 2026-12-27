import { useSyncExternalStore } from "react";
import { play, setSound, soundStore } from "./sound";

export default function VolumeControl() {
  const { volume, muted } = useSyncExternalStore(soundStore.subscribe, soundStore.get, soundStore.getDefault);
  const silent = muted || volume === 0;
  return (
    <div className="volume">
      <button
        aria-label={silent ? "Turn sound on" : "Mute sound"}
        aria-pressed={silent}
        onClick={() => {
          setSound({ muted: !silent, volume: volume || 0.7 });
          play("tap");
        }}
      >
        {silent ? "🔇" : "🔊"}
      </button>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        aria-label="Volume"
        value={muted ? 0 : volume}
        onChange={(e) => setSound({ volume: Number(e.target.value), muted: false })}
      />
    </div>
  );
}
