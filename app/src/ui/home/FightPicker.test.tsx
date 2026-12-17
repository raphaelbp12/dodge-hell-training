import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { FightPicker } from "./FightPicker";

test("the fights are one radio group in the given order, and picking one reports its encounter", async () => {
  const onSelect = vi.fn();
  render(
    <FightPicker encounterIds={["miasma", "leucoryx", "celestial"]} selectedId="miasma" onSelect={onSelect} />,
  );
  const radios = screen.getAllByRole("radio");
  expect(radios.map((radio) => radio.closest("label")!.textContent)).toEqual(["Miasma", "Leucoryx", "Celestial"]);
  expect(radios[0]).toBeChecked();
  expect(screen.queryByRole("radio", { name: "Full fight" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", { name: "Celestial" }));
  expect(onSelect).toHaveBeenCalledWith("celestial");
});
