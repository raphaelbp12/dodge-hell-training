import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { PaladinCard } from "./PaladinCard";

test("choosing Scout reports it and shows it checked", async () => {
  const onSkinChange = vi.fn();
  const { rerender } = render(<PaladinCard skin="paladin" onSkinChange={onSkinChange} />);
  expect(screen.getByRole("group", { name: "Look" })).toBeTruthy();
  expect((screen.getByRole("radio", { name: /Paladin/ }) as HTMLInputElement).checked).toBe(true);
  await userEvent.click(screen.getByRole("radio", { name: /Scout/ }));
  expect(onSkinChange).toHaveBeenCalledWith("scout");
  rerender(<PaladinCard skin="scout" onSkinChange={onSkinChange} />);
  expect((screen.getByRole("radio", { name: /Scout/ }) as HTMLInputElement).checked).toBe(true);
});
