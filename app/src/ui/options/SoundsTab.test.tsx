import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { OPTIONS_STORAGE_KEY } from "../../storage/stored-preference";
import { OptionsContext, useStoredOptions } from "./OptionsContext";
import { SoundsTab } from "./SoundsTab";

beforeEach(() => localStorage.clear());

function Tab() {
  return (
    <OptionsContext.Provider value={useStoredOptions()}>
      <SoundsTab />
    </OptionsContext.Provider>
  );
}

const box = (name: string) => screen.getByRole("checkbox", { name });
const stored = () => JSON.parse(localStorage.getItem(OPTIONS_STORAGE_KEY)!).sounds;

test("the volume slider shows its value and stores it at once", () => {
  render(<Tab />);
  const slider = screen.getByRole("slider", { name: "Volume" });
  expect(slider).toHaveAttribute("min", "0");
  expect(slider).toHaveAttribute("max", "100");
  expect(screen.getByRole("status")).toHaveTextContent("100%");
  fireEvent.change(slider, { target: { value: "35" } });
  expect(screen.getByRole("status")).toHaveTextContent("35%");
  expect(stored().volumePercent).toBe(35);
});

test("each switch stores its own option", async () => {
  const user = userEvent.setup();
  render(<Tab />);
  const switches = {
    Mute: "muted",
    Music: "music",
    "Almost hit": "almostHit",
    "Hit on enemy": "hitOnEnemy",
    "Hit on you": "hitOnPlayer",
    "Enemy shots": "enemyShots",
    "Low-health heartbeat": "lowHealthHeartbeat",
    "All sound effects": "allEffects",
  };
  for (const [name, key] of Object.entries(switches)) {
    await user.click(box(name));
    expect(stored()[key]).toBe(name === "Mute");
  }
});

test("All sound effects off disables the five below it and keeps their values", async () => {
  const user = userEvent.setup();
  render(<Tab />);
  const five = ["Almost hit", "Hit on enemy", "Hit on you", "Enemy shots", "Low-health heartbeat"];
  await user.click(box("Enemy shots"));
  await user.click(box("All sound effects"));
  for (const name of five) expect(box(name)).toBeDisabled();
  expect(box("Music")).toBeEnabled();
  await user.click(box("All sound effects"));
  for (const name of five) expect(box(name)).toBeEnabled();
  expect(box("Enemy shots")).not.toBeChecked();
  expect(box("Almost hit")).toBeChecked();
});
