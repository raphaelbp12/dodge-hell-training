import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { OPTIONS_STORAGE_KEY } from "../../storage/stored-preference";
import { GraphicsTab } from "./GraphicsTab";
import { OptionsContext, useStoredOptions } from "./OptionsContext";

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

function Tab() {
  return (
    <OptionsContext.Provider value={useStoredOptions()}>
      <GraphicsTab />
    </OptionsContext.Provider>
  );
}

const EIGHT = [
  "Screen shake",
  "Weapon beam",
  "Particles",
  "Projectile glow",
  "Player statuses",
  "Screen flashes",
  "Animated background",
  "Phase banner",
];
const box = (name: string) => screen.getByRole("checkbox", { name });
const stored = () => JSON.parse(localStorage.getItem(OPTIONS_STORAGE_KEY)!).graphics;

test("lists All effects, its eight switches, then the two it does not touch", () => {
  render(<Tab />);
  expect(screen.getAllByRole("checkbox").map((element) => element.closest("label")!.textContent)).toEqual([
    "All effects",
    ...EIGHT,
    "Damage numbers",
    "Health bars",
  ]);
  expect(screen.getByRole("heading", { name: "Numbers and bars", level: 3 })).toBeInTheDocument();
  expect(screen.getByText("The circle at the tip stays.")).toBeInTheDocument();
  expect(screen.getByText("Attack warnings always stay.")).toBeInTheDocument();
});

test("each switch stores its own option", async () => {
  const user = userEvent.setup();
  render(<Tab />);
  const switches = {
    "Screen shake": "screenShake",
    "Weapon beam": "weaponBeam",
    Particles: "particles",
    "Projectile glow": "projectileGlow",
    "Player statuses": "playerStatuses",
    "Screen flashes": "screenFlashes",
    "Animated background": "animatedBackground",
    "Phase banner": "phaseBanner",
    "Damage numbers": "damageNumbers",
    "Health bars": "healthBars",
    "All effects": "allEffects",
  };
  for (const [name, key] of Object.entries(switches)) {
    await user.click(box(name));
    expect(stored()[key]).toBe(false);
  }
});

test("All effects off disables the eight, keeps their values and leaves the other two enabled", async () => {
  const user = userEvent.setup();
  render(<Tab />);
  await user.click(box("Particles"));
  await user.click(box("All effects"));
  for (const name of EIGHT) expect(box(name)).toBeDisabled();
  expect(box("Damage numbers")).toBeEnabled();
  expect(box("Health bars")).toBeEnabled();
  await user.click(box("All effects"));
  for (const name of EIGHT) expect(box(name)).toBeEnabled();
  expect(box("Particles")).not.toBeChecked();
  expect(box("Screen shake")).toBeChecked();
});

test("says so when the system asks for reduced motion", () => {
  const note = /your system asks for reduced motion/i;
  const { unmount } = render(<Tab />);
  expect(screen.queryByText(note)).toBeNull();
  unmount();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  render(<Tab />);
  expect(screen.getByText(note)).toBeInTheDocument();
});
