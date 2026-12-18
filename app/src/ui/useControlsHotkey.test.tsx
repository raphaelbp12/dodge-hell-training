import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useControlsHotkey } from "./useControlsHotkey";

function HotkeyProbe({ onToggle, enabled }: { onToggle: () => void; enabled?: boolean }) {
  useControlsHotkey(onToggle, enabled);
  return <input aria-label="Name" />;
}

test("the Controls key is K by position, once per press, never with a modifier or while typing", () => {
  const onToggle = vi.fn();
  const { rerender } = render(<HotkeyProbe onToggle={onToggle} />);
  fireEvent.keyDown(window, { code: "KeyK" });
  expect(onToggle).toHaveBeenCalledTimes(1);
  for (const ignored of [
    { code: "KeyJ" },
    { code: "KeyK", repeat: true },
    { code: "KeyK", ctrlKey: true },
    { code: "KeyK", metaKey: true },
    { code: "KeyK", altKey: true },
  ])
    fireEvent.keyDown(window, ignored);
  screen.getByLabelText("Name").focus();
  fireEvent.keyDown(window, { code: "KeyK" });
  expect(onToggle).toHaveBeenCalledTimes(1);
  screen.getByLabelText("Name").blur();
  rerender(<HotkeyProbe onToggle={onToggle} enabled={false} />);
  fireEvent.keyDown(window, { code: "KeyK" });
  expect(onToggle).toHaveBeenCalledTimes(1);
});
