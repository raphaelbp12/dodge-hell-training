import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import type { ReplayPlayback } from "../replay/playback";
import { REPLAY_SCAN_BUDGET_MILLISECONDS, REPLAY_SCAN_MAX_STEPS_PER_FRAME, presentation } from "./presentation";
import { ReplayView, shouldPublishScan, shownAimRadians } from "./replay-view";

describe("shouldPublishScan", () => {
  it("publishes when the throttle has run out or the scan has a verdict", () => {
    expect(shouldPublishScan(0, null)).toBe(true);
    expect(shouldPublishScan(-5, null)).toBe(true);
    expect(shouldPublishScan(10, true)).toBe(true);
    expect(shouldPublishScan(10, false)).toBe(true);
  });

  it("holds back mid-scan progress inside the throttle", () => {
    expect(shouldPublishScan(10, null)).toBe(false);
  });
});

function fakePlayback(aim: number | undefined) {
  const state = { scanned: 0, verified: null as boolean | null, scans: 0, advance: 1 };
  const playback = {
    get scannedSteps() {
      return state.scanned;
    },
    inputNow: () => ({ aimRadians: aim }),
    view: () => ({ verified: state.verified }),
    scan: (shouldContinue: () => boolean) => {
      state.scans += 1;
      expect(shouldContinue()).toBe(true);
      state.scanned += state.advance;
    },
  };
  return { state, playback: playback as unknown as ReplayPlayback };
}

describe("shownAimRadians", () => {
  it("uses the recorded aim in a replay, and null when none was recorded", () => {
    expect(shownAimRadians(fakePlayback(1.5).playback, () => 9)).toBe(1.5);
    expect(shownAimRadians(fakePlayback(undefined).playback, () => 9)).toBeNull();
  });

  it("uses the live pointer without a replay", () => {
    expect(shownAimRadians(null, () => 0.25)).toBe(0.25);
    expect(shownAimRadians(null, () => null)).toBeNull();
  });
});

describe("ReplayView.scan", () => {
  const graphics = { setDepth: () => graphics, clear: () => graphics };
  const scene = { add: { graphics: () => graphics } } as unknown as Phaser.Scene;

  it("does nothing without a playback", () => {
    let published = 0;
    new ReplayView(scene).scan(null, 16, () => (published += 1));
    expect(published).toBe(0);
  });

  it("publishes first progress, then throttles to the HUD interval", () => {
    const { playback } = fakePlayback(0);
    const view = new ReplayView(scene);
    let published = 0;
    const publish = () => (published += 1);
    view.scan(playback, 0, publish);
    view.scan(playback, 1, publish);
    expect(published).toBe(1);
    view.scan(playback, presentation.hudIntervalMilliseconds, publish);
    expect(published).toBe(2);
  });

  it("does not publish when the scan made no progress", () => {
    const { playback, state } = fakePlayback(0);
    state.advance = 0;
    let published = 0;
    new ReplayView(scene).scan(playback, 0, () => (published += 1));
    expect(published).toBe(0);
  });

  it("stops a slice at the step cap when the clock never advances", () => {
    let steps = 0;
    const playback = {
      scannedSteps: 0,
      view: () => ({ verified: null }),
      scan: (shouldContinue: () => boolean) => {
        while (shouldContinue()) steps += 1;
      },
    } as unknown as ReplayPlayback;
    const now = vi.spyOn(performance, "now").mockReturnValue(1000);
    new ReplayView(scene).scan(playback, 0, () => undefined);
    now.mockRestore();
    expect(steps).toBe(REPLAY_SCAN_MAX_STEPS_PER_FRAME);
  });

  it("gives the scan a positive wall-clock budget", () => {
    expect(REPLAY_SCAN_BUDGET_MILLISECONDS).toBeGreaterThan(0);
  });
});
