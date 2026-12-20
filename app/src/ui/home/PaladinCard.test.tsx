import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { DEFAULT_GAME_OPTIONS } from "../../game/config/options";
import { OptionsContext } from "../options/OptionsContext";
import { PaladinCard } from "./PaladinCard";

test("shows the chosen speed and its travel", () => {
  render(
    <OptionsContext.Provider value={{ options: { ...DEFAULT_GAME_OPTIONS, playerSpeedStat: 60 }, update: () => {} }}>
      <PaladinCard />
    </OptionsContext.Provider>,
  );
  expect(screen.getByLabelText("Paladin stats")).toHaveTextContent("60 SPD");
  expect(screen.getByLabelText("Paladin stats")).toHaveTextContent("8.5 tiles/s");
});
