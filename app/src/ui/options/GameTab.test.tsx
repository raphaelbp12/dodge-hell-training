import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { OPTIONS_STORAGE_KEY } from "../../storage/stored-preference";
import { GameTab } from "./GameTab";
import { OptionsContext, useStoredOptions } from "./OptionsContext";

beforeEach(() => localStorage.clear());

function Tab() {
  return (
    <OptionsContext.Provider value={useStoredOptions()}>
      <GameTab />
    </OptionsContext.Provider>
  );
}

const stored = () => JSON.parse(localStorage.getItem(OPTIONS_STORAGE_KEY)!);

test("camera rotation is one of three radios, Normal by default", async () => {
  const user = userEvent.setup();
  render(<Tab />);
  expect(screen.getAllByRole("radio").map((element) => element.closest("label")!.textContent)).toEqual([
    "Slow",
    "Normal",
    "Fast",
  ]);
  expect(screen.getByRole("radio", { name: "Normal" })).toBeChecked();
  await user.click(screen.getByRole("radio", { name: "Fast" }));
  expect(stored().cameraRotationSpeed).toBe("fast");
});

test("the start countdown is a checkbox, on by default", async () => {
  const user = userEvent.setup();
  render(<Tab />);
  const box = screen.getByRole("checkbox", { name: "Start countdown" });
  expect(box).toBeChecked();
  await user.click(box);
  expect(stored().startCountdown).toBe(false);
});

test("the speed slider runs over the whole steps from 0 to 75 and says when it applies", () => {
  render(<Tab />);
  const slider = screen.getByRole("slider", { name: "Player speed" });
  expect(slider).toHaveAttribute("min", "0");
  expect(slider).toHaveAttribute("max", "75");
  expect(slider).toHaveAttribute("step", "1");
  expect(slider).toHaveValue("41");
  expect(slider).toHaveAttribute("aria-valuetext", "41 SPD (7.1 tiles/s)");
  expect(screen.getByText("41 SPD (7.1 tiles/s)")).toBeInTheDocument();
  expect(screen.getByText("Applies from your next start or retry. Training only.")).toBeInTheDocument();
  expect(screen.getByText("The Paladin's own speed is 41 SPD.")).toBeInTheDocument();
  fireEvent.change(slider, { target: { value: "60" } });
  expect(stored().playerSpeedStat).toBe(60);
  expect(screen.getByText("60 SPD (8.5 tiles/s)")).toBeInTheDocument();
});
