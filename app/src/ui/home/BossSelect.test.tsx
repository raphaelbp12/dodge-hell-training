import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { encounterConfigOf } from "../../game/config/encounter";
import { BossSelect } from "./BossSelect";

test("the cards are grouped as RotMG and Custom, and the selected boss stands in front of its portal", () => {
  const { container, rerender } = render(<BossSelect selectedId="celestial" onSelect={vi.fn()} records={[]} customBosses />);
  expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["RotMG", "Custom"]);
  expect(screen.getAllByRole("radio")).toHaveLength(10);
  expect(screen.getByRole("radio", { name: "Oryx 3" })).toBeChecked();
  const art = () => [...container.querySelectorAll("[data-art]")].map((svg) => svg.getAttribute("data-art"));
  expect(art()).toContain("celestial");
  rerender(<BossSelect selectedId="loom" onSelect={vi.fn()} records={[]} customBosses />);
  expect(screen.getByRole("radio", { name: "Loom" })).toBeChecked();
  expect(art()).not.toContain("celestial");
});

test("each card is a radio named by the boss alone, showing its dungeon, label and best time", () => {
  const onSelect = vi.fn();
  render(
    <BossSelect
      selectedId="killer-bee-queen"
      customBosses={false}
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
  expect(queen).toHaveAccessibleDescription(/The Nest.*Unpolished.*Best 42\.3 s/);
  expect(screen.getByText("Best 42.3 s")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "Crystal Worm" }));
  expect(onSelect).toHaveBeenCalledWith("crystal-worm");
  fireEvent.click(screen.getByRole("radio", { name: "Oryx 3" }));
  expect(onSelect).toHaveBeenLastCalledWith("miasma");
});
