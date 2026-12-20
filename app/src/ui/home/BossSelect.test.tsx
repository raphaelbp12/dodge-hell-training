import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { encounterConfigOf } from "../../game/config/encounter";
import { BossSelect } from "./BossSelect";

test("the cards are grouped as RotMG and Custom, and every boss stands in front of its portal", () => {
  const { container } = render(<BossSelect selectedId="loom" onSelect={vi.fn()} records={[]} customBosses />);
  expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["RotMG", "Custom"]);
  expect(screen.getAllByRole("radio")).toHaveLength(12);
  expect(screen.getByRole("radio", { name: "Loom" })).toBeChecked();
  const art = (name: string) =>
    [...screen.getByRole("radio", { name }).parentElement!.querySelectorAll("[data-art]")].map((svg) =>
      svg.getAttribute("data-art"),
    );
  expect(art("Kitsune Umi")).toEqual(["moonlight-village", "kitsune-umi"]);
  expect(art("Crystal Worm")).toEqual(["crystal-cavern", "crystal-worm"]);
  expect(art("Oryx 3")).toEqual(["oryxs-sanctuary", "miasma", "leucoryx", "celestial"]);
  expect(container.querySelectorAll('[data-art="loom"]')).toHaveLength(1);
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
