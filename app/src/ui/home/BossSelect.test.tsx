import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { encounterConfigOf } from "../../game/config/encounter";
import { BossSelect } from "./BossSelect";

test("each card is a radio named by the boss alone, showing phases and the best time", () => {
  const onSelect = vi.fn();
  render(
    <BossSelect
      selectedId="killer-bee-queen"
      onSelect={onSelect}
      records={[
        {
          id: "a",
          rulesVersion: encounterConfigOf("killer-bee-queen").rulesVersion,
          elapsedSeconds: 42.25,
          hitsTaken: 3,
          outcome: "death",
        },
      ]}
    />,
  );
  const queen = screen.getByRole("radio", { name: "Killer Bee Queen" });
  expect(queen).toBeChecked();
  expect(screen.getByText("8 phases")).toBeVisible();
  expect(screen.getByText("Best 42.3 s")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "Crystal Worm" }));
  expect(onSelect).toHaveBeenCalledWith("crystal-worm");
});
