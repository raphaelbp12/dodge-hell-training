import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { TaggerConfirmBar } from "./TaggerConfirmBar";

function renderBar() {
  const calls: string[] = [];
  const onConfirm = vi.fn(() => calls.push("confirm"));
  const onClear = vi.fn(() => calls.push("clear"));
  render(<TaggerConfirmBar message="Discard the study?" onConfirm={onConfirm} onClear={onClear} />);
  return { calls, onConfirm };
}

test("Confirm clears the prompt, then runs the confirmed action", async () => {
  const { calls } = renderBar();
  expect(screen.getByRole("alertdialog", { name: "Confirm" })).toHaveTextContent("Discard the study?");
  await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(calls).toEqual(["clear", "confirm"]);
});

test("Cancel only clears the prompt", async () => {
  const { calls } = renderBar();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(calls).toEqual(["clear"]);
});
