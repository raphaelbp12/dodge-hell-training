import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RefObject } from "react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { OPTIONS_STORAGE_KEY } from "../../storage/stored-preference";
import { OptionsContext, useStoredOptions } from "./OptionsContext";
import { OptionsDialog } from "./OptionsDialog";

beforeAll(() => {
  // jsdom implements neither `showModal` nor `close`.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

beforeEach(() => localStorage.clear());

function Dialog({ onClose = vi.fn(), fallback }: { onClose?: () => void; fallback?: RefObject<HTMLElement | null> }) {
  return (
    <OptionsContext.Provider value={useStoredOptions()}>
      <OptionsDialog onClose={onClose} fallbackFocus={fallback} />
    </OptionsContext.Provider>
  );
}

const tab = (name: string) => screen.getByRole("tab", { name });

test("opens as a modal dialog titled Options on its first tab, which has focus", () => {
  render(<Dialog />);
  expect(screen.getByRole("dialog", { name: "Options" })).toHaveAttribute("open");
  expect(screen.getAllByRole("tab").map((element) => element.textContent)).toEqual(["Graphics", "Sounds", "Keys"]);
  expect(tab("Graphics")).toHaveAttribute("aria-selected", "true");
  expect(tab("Graphics")).toHaveFocus();
  expect(screen.getByRole("tabpanel", { name: "Graphics" })).toBeInTheDocument();
});

test("a click and the arrow keys change the tab, wrapping around", async () => {
  const user = userEvent.setup();
  render(<Dialog />);
  await user.click(tab("Keys"));
  expect(screen.getByRole("tabpanel", { name: "Keys" })).toBeInTheDocument();
  await user.keyboard("{ArrowRight}");
  expect(tab("Graphics")).toHaveFocus();
  expect(tab("Graphics")).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{ArrowLeft}");
  expect(tab("Keys")).toHaveFocus();
  expect(screen.getByRole("tabpanel", { name: "Keys" })).toBeInTheDocument();
});

test("the Keys tab lists every group of keys", async () => {
  const user = userEvent.setup();
  render(<Dialog />);
  await user.click(tab("Keys"));
  for (const group of ["Fight", "Camera and view", "Menus", "Replay playback"])
    expect(screen.getByRole("heading", { name: group, level: 3 })).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toHaveTextContent("The Help page explains every status effect.");
});

test("Close and Escape ask to close, Escape without dismissing natively", async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<Dialog onClose={onClose} />);
  await user.click(screen.getByRole("button", { name: "Close" }));
  const cancel = new Event("cancel", { cancelable: true });
  screen.getByRole("dialog").dispatchEvent(cancel);
  expect(cancel.defaultPrevented).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("unmounting closes the dialog and gives focus back to the opener", () => {
  const opener = document.body.appendChild(document.createElement("button"));
  opener.focus();
  const { unmount } = render(<Dialog />);
  const dialog = screen.getByRole("dialog");
  unmount();
  expect(dialog).not.toHaveAttribute("open");
  expect(opener).toHaveFocus();
  opener.remove();
});

test("with no opener, closing gives focus to the fallback", () => {
  const start = document.body.appendChild(document.createElement("button"));
  const { unmount } = render(<Dialog fallback={{ current: start }} />);
  unmount();
  expect(start).toHaveFocus();
  start.remove();
});

test("the startup box is unticked at first, is remembered on every tab, and can be cleared", async () => {
  const user = userEvent.setup();
  const stored = () => JSON.parse(localStorage.getItem(OPTIONS_STORAGE_KEY)!).openOnStartup;
  render(<Dialog />);
  const box = screen.getByRole("checkbox", { name: "Do not open this dialog on startup" });
  expect(box).not.toBeChecked();
  await user.click(box);
  expect(box).toBeChecked();
  expect(stored()).toBe(false);
  await user.click(tab("Keys"));
  await user.click(box);
  expect(stored()).toBe(true);
});
