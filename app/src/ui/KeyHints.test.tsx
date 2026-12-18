import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { KeyHints, KeyList } from "./KeyHints";

/** Each row's text, keys first: "WASD" + "Move". */
function rowsOf(list: Element) {
  return [...list.children].map((row) => row.textContent);
}

test("the fight overlays show the Fight keys and the Camera keys as two lists, with short actions", () => {
  render(<KeyHints />);
  const [fight, camera, ...rest] = screen.getByRole("group", { name: "Fight keys" }).children;
  expect(rest).toEqual([]);
  expect(rowsOf(fight)).toEqual(["WASDMove", "MouseAim weapon", "RRetry", "EscPause", "KControls"]);
  expect(rowsOf(camera)).toEqual(["QERotate camera", "ZReset camera", "OPZoom", "HHide overlays"]);
});

test("a Challenge run names R after its button", () => {
  render(<KeyHints retryLabel="Restart run" />);
  expect(screen.getByText("R").closest("div")).toHaveTextContent("RRestart run");
  expect(screen.queryByText("Retry")).not.toBeInTheDocument();
});

test("the full list groups the keys by where they work, each key on its own cap", () => {
  render(<KeyList />);
  const rowsUnder = (heading: string) =>
    rowsOf(screen.getByRole("heading", { name: heading, level: 3 }).nextElementSibling!);
  expect(rowsUnder("Fight")).toEqual([
    "WASDMove",
    "MouseAim weapon",
    "RRetry at once. In a Challenge run: restart the run",
    "EscPause / resume, or close Controls",
    "KOpen / close Controls (in a replay it plays and pauses)",
  ]);
  expect(rowsUnder("Camera and view")).toEqual([
    "QERotate camera counter-clockwise / clockwise",
    "ZReset camera angle",
    "OPZoom out / in",
    "HHide / show hit zone, status chips and time",
  ]);
  expect(rowsUnder("Menus")).toEqual([
    "EnterStart the fight or the run",
    "ADChallenge page: change the difficulty (the left and right arrows too)",
  ]);
  expect(rowsUnder("Replay playback")).toEqual([
    "SpaceKPlay / pause (play again at the end)",
    "←→Back / forward 5 seconds",
    "Shift+←Shift+→Previous / next hit",
    ",.Previous / next frame",
    "↓↑Slower / faster",
  ]);
  expect(screen.getByText("Q").tagName).toBe("KBD");
  expect(screen.getByText("E").tagName).toBe("KBD");
});
