import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { playlistOf } from "../../game/config/playlists";
import { RunTrail } from "./RunTrail";

const renderTrail = (cleared: number, showcaseId = "celestial") => {
  render(<RunTrail playlist={playlistOf("easy")} cleared={cleared} showcaseId={showcaseId} />);
  const stops = screen.getAllByRole("heading").map((heading) => heading.parentElement!);
  const indexesWith = (elements: HTMLElement[], attribute: string) =>
    elements.flatMap((element, index) => (element.hasAttribute(attribute) ? [index] : []));
  return { stops, fights: screen.getAllByRole("listitem"), indexesWith };
};

test("consecutive fights in one dungeon share a stop, and the fights stay numbered in run order", () => {
  const { stops, fights } = renderTrail(0);
  expect(stops.map((stop) => [within(stop).getByRole("heading").textContent, within(stop).getAllByRole("listitem").length])).toEqual([
    ["The Nest", 2],
    ["Oryx's Sanctuary", 2],
    ["The Shatters", 1],
    ["Oryx's Sanctuary", 1],
    ["Moonlight Village", 1],
  ]);
  expect(fights.map((fight) => fight.textContent)).toEqual([
    "1Queen: Pond BarrageCut to 60% health",
    "2Queen: Glaive CircleCut to 45% health",
    "3LeucoryxSurvive 30 s",
    "4MiasmaSurvive 30 s",
    "5PatienceSurvive 30 s",
    "6CelestialSurvive 30 s",
    "7Umi: RageSurvive 30 s",
  ]);
});

test.each([
  [0, [], []],
  [1, [], []],
  [2, [1], [0]],
  [3, [1], [0]],
  [4, [1, 2], [0, 1]],
  [7, [1, 2, 3, 4], [0, 1, 2, 3, 4]],
])("a best of %i fights fills the line as far as it got", (cleared, reached, done) => {
  const { stops, fights, indexesWith } = renderTrail(cleared);
  expect(indexesWith(stops, "data-reached")).toEqual(reached);
  expect(indexesWith(stops, "data-cleared")).toEqual(done);
  expect(indexesWith(fights, "data-cleared")).toEqual(Array.from({ length: cleared }, (_, index) => index));
});

test("the fight in the live preview is marked", () => {
  const { fights, indexesWith } = renderTrail(0, "patience");
  expect(indexesWith(fights, "data-showcase")).toEqual([4]);
});
