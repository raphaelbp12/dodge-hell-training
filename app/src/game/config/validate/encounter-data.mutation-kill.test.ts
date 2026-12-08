import { describe, expect, test } from "vitest";
import encounterData from "../../data/encounter.json";
import { validateEncounterData } from "../data";
import { type Json, clone, expectRejectedAt } from "./test-support";

// ------------------------------------------------------------------- encounter

describe("validateEncounterData", () => {
  const encounter = (edit: (data: Json) => void = () => undefined) => {
    const data = clone(encounterData) as Json;
    edit(data);
    return () => validateEncounterData(data);
  };

  test("keeps every shared block", () => {
    const result = encounter()();
    expect(result.simulation.fixedStepSeconds).toBeCloseTo(1 / 60, 12);
    expect(result.simulation.maxStepsPerUpdate).toBe(8);
    expect(result.player.spawnTiles).toEqual({ x: 0, y: 0 });
    expect(result.player.body.shape).toBe("beveled-octagon");
    expect(result.camera).toEqual({
      cssPixelsPerTile: 32,
      defaultZoom: 1,
      minZoom: 0.25,
      maxZoom: 3,
      zoomStep: 0.125,
    });
    expect(result.presentation.lobTelegraphSeconds).toBe(0.3);
    expect(result.encounters["crystal-worm"].session).toEqual({
      startCountdownSeconds: 3,
      retryCountdownSeconds: 0,
      historyLimit: 100,
    });
  });

  test("zoom bounds are inclusive at both ends and rejected beyond", () => {
    const zoom = (min: number, max: number, current: number) =>
      encounter((data) => {
        data.camera.minZoom = min;
        data.camera.maxZoom = max;
        data.camera.defaultZoom = current;
      });
    expect(zoom(1, 1, 1)).not.toThrow();
    expect(zoom(1, 2, 1)).not.toThrow();
    expect(zoom(1, 2, 2)).not.toThrow();
    expectRejectedAt(zoom(1, 2, 0.5), "encounter.camera.defaultZoom");
    expectRejectedAt(zoom(1, 2, 3), "encounter.camera.defaultZoom");
    expectRejectedAt(zoom(2, 1, 1.5), "encounter.camera.defaultZoom");
  });
});
