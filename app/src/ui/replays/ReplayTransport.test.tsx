import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import type { PlaybackView } from "../../game/replay/playback";
import { ReplayTransport } from "./ReplayTransport";

const base: PlaybackView = {
  step: 100,
  totalSteps: 300,
  scannedSteps: 300,
  fixedStepSeconds: 0.1,
  marks: [
    { kind: "hit", step: 60, damageHp: 40 },
    { kind: "phase", step: 150, phaseIndex: 1 },
    { kind: "hit", step: 200, damageHp: 80 },
  ],
  speed: 1,
  atEnd: false,
  verified: true,
};

function setup(playback: Partial<PlaybackView> = {}, extra: { paused?: boolean; keysEnabled?: boolean } = {}) {
  const calls = {
    onPlay: vi.fn(),
    onPause: vi.fn(),
    onSeek: vi.fn(),
    onSeekBy: vi.fn(),
    onSpeed: vi.fn(),
    onRestart: vi.fn(),
  };
  const ui = (view: PlaybackView) => (
    <ReplayTransport playback={view} paused={extra.paused ?? false} keysEnabled={extra.keysEnabled} {...calls} />
  );
  const result = render(ui({ ...base, ...playback }));
  return { ...calls, ...result };
}
const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const press = (code: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { code, ...init });

describe("buttons", () => {
  test("restart, skip and frame buttons", async () => {
    const t = setup();
    await click("Restart");
    expect(t.onRestart).toHaveBeenCalledOnce();
    await click("Back 5 seconds");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(-50);
    await click("Forward 5 seconds");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(50);
    await click("Next frame");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(1);
    await click("Previous frame");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(-1);
    expect(t.onSeek).not.toHaveBeenCalled();
  });
  test("frame buttons pause a playing replay first, not a paused one", async () => {
    const playing = setup();
    await click("Next frame");
    expect(playing.onPause).toHaveBeenCalledOnce();
    playing.unmount();
    const paused = setup({}, { paused: true });
    await click("Next frame");
    expect(paused.onPause).not.toHaveBeenCalled();
  });
  test("the toggle plays, pauses and restarts at the end", async () => {
    const playing = setup();
    await click("Pause");
    expect(playing.onPause).toHaveBeenCalledOnce();
    playing.unmount();
    const paused = setup({}, { paused: true });
    await click("Play");
    expect(paused.onPlay).toHaveBeenCalledOnce();
    paused.unmount();
    const ended = setup({ atEnd: true, step: 300 });
    await click("Play");
    expect(ended.onRestart).toHaveBeenCalledOnce();
    expect(ended.onPlay).not.toHaveBeenCalled();
  });
  test("hit buttons jump a lead-in before the hit and disable without a target", async () => {
    const t = setup();
    await click("Next hit");
    expect(t.onSeek).toHaveBeenLastCalledWith(185);
    await click("Previous hit");
    expect(t.onSeek).toHaveBeenLastCalledWith(45);
    t.unmount();
    setup({ marks: [] });
    expect(screen.getByRole("button", { name: "Next hit" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous hit" })).toBeDisabled();
  });
  test("two identical hit marks render twice without a duplicate-key error", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const same = { kind: "hit", step: 142, damageHp: 128 } as const;
    const t = setup({ marks: [same, same] });
    expect(t.container.querySelectorAll('[title$="128 damage"]')).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("speed", () => {
  test("one radio per speed, the current one checked", async () => {
    const t = setup({ speed: 2 });
    const group = screen.getByRole("radiogroup", { name: "Playback speed" });
    expect(group.querySelectorAll('[role="radio"]')).toHaveLength(5);
    expect(screen.getByRole("radio", { name: "2x" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "1x" })).toHaveAttribute("aria-checked", "false");
    await userEvent.click(screen.getByRole("radio", { name: "0.25x" }));
    expect(t.onSpeed).toHaveBeenCalledWith(0.25);
  });
});

describe("timeline", () => {
  test("range value, max, valuetext and readout", () => {
    setup();
    const range = screen.getByRole("slider", { name: "Replay position" });
    expect(range).toHaveAttribute("max", "300");
    expect(range).toHaveValue("100");
    expect(range).toHaveAttribute("aria-valuetext", "0:10.0 of 0:30.0");
    expect(screen.getByLabelText("Replay time")).toHaveTextContent("0:10.0 / 0:30.0");
  });
  test("a drag beyond the scanned edge is clamped", () => {
    const t = setup({ scannedSteps: 150 });
    fireEvent.change(screen.getByRole("slider", { name: "Replay position" }), { target: { value: "250" } });
    expect(t.onSeek).toHaveBeenLastCalledWith(150);
  });
  test("marks sit at their fraction with titles", () => {
    setup();
    expect(screen.getByTitle("0:06.0, 40 damage")).toHaveStyle({ left: "20%" });
    expect(screen.getByTitle("0:20.0, 80 damage")).toHaveStyle({ height: "100%" });
    expect(screen.getByTitle("Phase 2")).toHaveStyle({ left: "50%" });
    expect(screen.getByText("2 hits marked")).toBeInTheDocument();
  });
  test("a single hit is singular", () => {
    setup({ marks: [{ kind: "hit", step: 5, damageHp: 1 }] });
    expect(screen.getByText("1 hit marked")).toBeInTheDocument();
  });
  test("reading status only while the scan runs; differs line only when unverified", () => {
    const t = setup({ verified: null, scannedSteps: 100 });
    expect(screen.getByRole("status")).toHaveTextContent("Reading replay...");
    t.unmount();
    const done = setup({ verified: false });
    expect(screen.queryByText("Reading replay...")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(
      "This playback differs from the recording (hits or length).",
    );
    done.unmount();
    setup();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("keyboard", () => {
  test("every shortcut", () => {
    const t = setup();
    press("Space");
    expect(t.onPause).toHaveBeenCalledTimes(1);
    press("KeyK");
    expect(t.onPause).toHaveBeenCalledTimes(2);
    press("ArrowLeft");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(-50);
    press("ArrowRight");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(50);
    press("ArrowRight", { shiftKey: true });
    expect(t.onSeek).toHaveBeenLastCalledWith(185);
    press("ArrowLeft", { shiftKey: true });
    expect(t.onSeek).toHaveBeenLastCalledWith(45);
    press("Period");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(1);
    press("Comma");
    expect(t.onSeekBy).toHaveBeenLastCalledWith(-1);
    press("ArrowUp");
    expect(t.onSpeed).toHaveBeenLastCalledWith(2);
    press("ArrowDown");
    expect(t.onSpeed).toHaveBeenLastCalledWith(0.5);
  });
  test("handled keys are prevented; unknown keys and a held toggle are not acted on", () => {
    const t = setup({}, { paused: true });
    expect(fireEvent.keyDown(window, { code: "Space", cancelable: true })).toBe(false);
    expect(fireEvent.keyDown(window, { code: "KeyX", cancelable: true })).toBe(true);
    press("Space", { repeat: true });
    expect(t.onPlay).toHaveBeenCalledTimes(1);
  });
  test("space at the end restarts", () => {
    const t = setup({ atEnd: true });
    press("Space");
    expect(t.onRestart).toHaveBeenCalledOnce();
  });
  test("ignored from a button, an input, with a modifier and when disabled", () => {
    const t = setup();
    fireEvent.keyDown(screen.getByRole("button", { name: "Restart" }), { code: "Space" });
    fireEvent.keyDown(screen.getByRole("slider"), { code: "ArrowLeft" });
    press("Space", { ctrlKey: true });
    press("Space", { metaKey: true });
    press("Space", { altKey: true });
    expect(t.onPause).not.toHaveBeenCalled();
    expect(t.onSeek).not.toHaveBeenCalled();
    expect(t.onSeekBy).not.toHaveBeenCalled();
    t.unmount();
    const off = setup({}, { keysEnabled: false });
    press("Space");
    expect(off.onPause).not.toHaveBeenCalled();
  });
  test("a focused button keeps every shortcut except Space, its own activation", () => {
    const t = setup();
    const button = screen.getByRole("button", { name: "Restart" });
    fireEvent.keyDown(button, { code: "Space" });
    expect(t.onPause).not.toHaveBeenCalled();
    fireEvent.keyDown(button, { code: "KeyK" });
    expect(t.onPause).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, { code: "ArrowRight" });
    expect(t.onSeekBy).toHaveBeenLastCalledWith(50);
    fireEvent.keyDown(button, { code: "Comma" });
    expect(t.onSeekBy).toHaveBeenLastCalledWith(-1);
    fireEvent.keyDown(button, { code: "Period" });
    expect(t.onSeekBy).toHaveBeenLastCalledWith(1);
  });
  test("the focused slider keeps Space, K, comma and period but leaves the arrows to it", () => {
    const t = setup();
    const slider = screen.getByRole("slider");
    for (const init of [{}, { shiftKey: true }]) {
      for (const code of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) fireEvent.keyDown(slider, { code, ...init });
    }
    expect(t.onSeek).not.toHaveBeenCalled();
    expect(t.onSeekBy).not.toHaveBeenCalled();
    expect(t.onSpeed).not.toHaveBeenCalled();
    fireEvent.keyDown(slider, { code: "Space" });
    fireEvent.keyDown(slider, { code: "KeyK" });
    expect(t.onPause).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(slider, { code: "Comma" });
    expect(t.onSeekBy).toHaveBeenLastCalledWith(-1);
    fireEvent.keyDown(slider, { code: "Period" });
    expect(t.onSeekBy).toHaveBeenLastCalledWith(1);
  });
  test("a text field, textarea, select or editable element ignores every shortcut", () => {
    const t = setup();
    const targets = [
      document.createElement("input"),
      document.createElement("textarea"),
      document.createElement("select"),
      document.createElement("div"),
    ];
    targets[3]?.setAttribute("contenteditable", "true");
    for (const target of targets) {
      document.body.append(target);
      for (const code of ["Space", "KeyK", "ArrowLeft", "Comma", "Period"]) fireEvent.keyDown(target, { code });
      target.remove();
    }
    expect(t.onPause).not.toHaveBeenCalled();
    expect(t.onSeek).not.toHaveBeenCalled();
    expect(t.onSeekBy).not.toHaveBeenCalled();
  });
  test("the listener is removed on unmount", () => {
    const t = setup();
    t.unmount();
    press("Space");
    expect(t.onPause).not.toHaveBeenCalled();
  });
});
