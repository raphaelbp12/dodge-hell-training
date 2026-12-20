import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { KeyHints, KeyList } from "../KeyHints";
import { useOptionsHotkey } from "../useOptionsHotkey";
import { KeysTab } from "./KeysTab";
import { OptionsContext, useStoredOptions } from "./OptionsContext";

beforeEach(() => localStorage.clear());

function Screens({ onHotkey = () => {} }) {
  useOptionsHotkey(onHotkey);
  return (
    <OptionsContext.Provider value={useStoredOptions()}>
      <KeysTab />
      <section aria-label="pause">
        <KeyHints />
      </section>
      <section aria-label="help">
        <KeyList />
      </section>
    </OptionsContext.Provider>
  );
}

const key = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}:`) });
const region = (name: string) => within(screen.getByRole("region", { name }));

test("a changed key shows on the tab, the pause card and the Help page", async () => {
  const user = userEvent.setup();
  render(<Screens />);
  expect(region("pause").getByText("WASD")).toBeInTheDocument();
  await user.click(key("Move up"));
  expect(key("Move up")).toHaveTextContent("Press a key");
  await user.keyboard("t");
  expect(key("Move up")).toHaveTextContent("T");
  for (const name of ["pause", "help"]) {
    expect(region(name).queryByText("WASD")).not.toBeInTheDocument();
    expect(["T", "A", "S", "D"].map((label) => region(name).getAllByText(label)[0].tagName)).toEqual(Array(4).fill("KBD"));
  }
});

test("a refused key names the other action and the wait goes on", async () => {
  const user = userEvent.setup();
  render(<Screens />);
  await user.click(key("Move up"));
  await user.keyboard("s");
  expect(screen.getByRole("status")).toHaveTextContent("Already used by Move down.");
  expect(key("Move up")).toHaveTextContent("Press a key");
  await user.keyboard("t");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("Escape cancels the wait and nothing else", async () => {
  const user = userEvent.setup();
  render(<Screens />);
  await user.click(key("Move up"));
  expect(fireEvent.keyDown(key("Move up"), { code: "Escape", key: "Escape" })).toBe(false);
  expect(key("Move up")).toHaveTextContent("W");
});

test("the Enter that started the wait and its repeat are not captured", async () => {
  const user = userEvent.setup();
  render(<Screens />);
  key("Move up").focus();
  await user.keyboard("{Enter>}");
  fireEvent.keyDown(key("Move up"), { code: "Enter", key: "Enter", repeat: true });
  expect(key("Move up")).toHaveTextContent("Press a key");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("a right click is captured and opens no menu", async () => {
  const user = userEvent.setup();
  render(<Screens />);
  await user.click(key("Move up"));
  expect(fireEvent.mouseDown(key("Move up"), { button: 2 })).toBe(false);
  expect(fireEvent.contextMenu(key("Move up"))).toBe(false);
  expect(key("Move up")).toHaveTextContent("Right mouse");
  fireEvent.mouseDown(key("Move up"), { button: 0 });
  expect(fireEvent.contextMenu(key("Move up"))).toBe(true);
});

test("the Options hotkey does not act while waiting", async () => {
  const user = userEvent.setup();
  const onHotkey = vi.fn();
  render(<Screens onHotkey={onHotkey} />);
  await user.click(key("Move up"));
  await user.keyboard("k");
  expect(onHotkey).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("That key is fixed.");
});

test("Reset keys restores the defaults; a Shift shows the Sticky Keys note", async () => {
  const user = userEvent.setup();
  render(<Screens />);
  expect(screen.queryByText(/Pressing Shift five times/)).not.toBeInTheDocument();
  await user.click(key("Retry"));
  fireEvent.keyDown(key("Retry"), { code: "ShiftLeft", key: "Shift" });
  expect(key("Retry")).toHaveTextContent("Left Shift");
  expect(screen.getByText(/Pressing Shift five times/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Reset keys" }));
  expect(key("Retry")).toHaveTextContent("R");
  expect(screen.queryByText(/Pressing Shift five times/)).not.toBeInTheDocument();
});
