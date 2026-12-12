import { useFullscreen } from "./useFullscreen";

/** Toggles fullscreen, then hands focus back (`onDone`) so play continues. */
export function FullscreenButton({ onDone }: { onDone: () => void }) {
  const fullscreen = useFullscreen();
  if (!fullscreen.enabled) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await fullscreen.toggle();
        } finally {
          onDone();
        }
      }}
    >
      {fullscreen.active ? "Exit fullscreen" : "Fullscreen"}
    </button>
  );
}
