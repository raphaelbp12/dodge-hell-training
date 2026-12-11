import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { SessionListEntry } from "./taggerSessions";
import { TaggerSessionsTable } from "./TaggerSessionsTable";

const entries: readonly SessionListEntry[] = [
  {
    readable: true,
    key: "clip.mp4",
    fileName: "clip.mp4",
    archetypeId: null,
    markCount: 7,
    savedAt: "2026-01-02T03:04:05.000Z",
  },
  { readable: false, key: "broken" },
];

function renderTable(error: string | null = null) {
  const onRestore = vi.fn<(key: string) => void>();
  const onDiscard = vi.fn<(key: string) => void>();
  const onDismiss = vi.fn<() => void>();
  render(
    <TaggerSessionsTable
      entries={entries}
      error={error}
      onRestore={onRestore}
      onDiscard={onDiscard}
      onDismiss={onDismiss}
    />,
  );
  const rows = screen.getAllByRole("row").slice(1);
  return { onRestore, onDiscard, onDismiss, rows };
}

test("a readable session shows its file, monster and marks, and restores or discards by key", async () => {
  const { onRestore, onDiscard, rows } = renderTable();
  expect(rows[0]).toHaveTextContent("clip.mp4");
  expect(rows[0]).toHaveTextContent("primary");
  expect(rows[0]).toHaveTextContent("7");
  await userEvent.click(within(rows[0]).getByRole("button", { name: "Restore" }));
  expect(onRestore).toHaveBeenCalledWith("clip.mp4");
  await userEvent.click(within(rows[0]).getByRole("button", { name: "Discard" }));
  expect(onDiscard).toHaveBeenCalledWith("clip.mp4");
});

test("an unreadable session can only be discarded", async () => {
  const { onDiscard, rows } = renderTable();
  expect(rows[1]).toHaveTextContent("Unreadable: broken");
  expect(within(rows[1]).queryByRole("button", { name: "Restore" })).toBeNull();
  await userEvent.click(within(rows[1]).getByRole("button", { name: "Discard" }));
  expect(onDiscard).toHaveBeenCalledWith("broken");
});

test("a storage error is announced, and the list can be dismissed", async () => {
  const { onDismiss } = renderTable("quota exceeded");
  expect(screen.getByRole("alert")).toHaveTextContent("Saved sessions are unavailable: quota exceeded");
  await userEvent.click(screen.getByRole("button", { name: "Dismiss list" }));
  expect(onDismiss).toHaveBeenCalledOnce();
});
