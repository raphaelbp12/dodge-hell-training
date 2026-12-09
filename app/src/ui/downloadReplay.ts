import type { ReplayFile } from "../game/replay/replay";

export const serializeReplay = (file: ReplayFile): string =>
  JSON.stringify(file);

export const replayFileName = (file: ReplayFile): string =>
  `replay-${file.encounterId}-${file.seed}.json`;

/** Hands the recording to the browser as a `.json` download; persists nothing (D-46-2). */
export function downloadReplay(file: ReplayFile): void {
  const url = URL.createObjectURL(
    new Blob([serializeReplay(file)], { type: "application/json" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = replayFileName(file);
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Revoking in the same task can cancel the download in some engines.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
