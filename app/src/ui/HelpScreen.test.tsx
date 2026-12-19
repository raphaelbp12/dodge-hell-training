import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import {
  CONDITION_DESCRIPTIONS,
  CONDITION_KEYS,
  CONDITION_LABELS,
  INERT_CONDITIONS,
} from "../game/simulation/conditions";
import { HelpScreen } from "./HelpScreen";

const isInert = (key: string) => (INERT_CONDITIONS as readonly string[]).includes(key);

test("is titled Help and lists every group of keys", () => {
  render(<HelpScreen customBosses={false} onCustomBossesChange={vi.fn()} />);
  expect(screen.getByRole("heading", { name: "Help", level: 2 })).toBeInTheDocument();
  for (const group of ["Fight", "Camera and view", "Menus", "Replay playback", "Feature Flags", "Status effects"])
    expect(screen.getByRole("heading", { name: group, level: 3 })).toBeInTheDocument();
  expect(screen.getByText("WASD").tagName).toBe("KBD");
});

test("describes every status effect, the ones that change play first and the inert ones marked", () => {
  render(<HelpScreen customBosses={false} onCustomBossesChange={vi.fn()} />);
  const list = screen.getByRole("heading", { name: "Status effects" }).nextElementSibling!;
  const terms = [...list.querySelectorAll("dt")].map((term) => term.textContent);
  expect(terms).toEqual([
    ...CONDITION_KEYS.filter((key) => !isInert(key)).map((key) => CONDITION_LABELS[key]),
    ...CONDITION_KEYS.filter(isInert).map((key) => `${CONDITION_LABELS[key]} (inert)`),
  ]);
});

test("describes permanent-capable conditions as Until death, but not timed-only Bleeding", () => {
  render(<HelpScreen customBosses={false} onCustomBossesChange={vi.fn()} />);
  for (const key of ["sick", "silenced", "drought"] as const) {
    expect(
      screen.getAllByText(`${CONDITION_DESCRIPTIONS[key]} Duration when permanent: Until death.`).length,
    ).toBeGreaterThan(0);
  }
  expect(screen.getByText(CONDITION_DESCRIPTIONS.bleeding)).toBeInTheDocument();
});
