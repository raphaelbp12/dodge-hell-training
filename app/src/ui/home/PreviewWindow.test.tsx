import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { encounterConfigOf } from "../../game/config/encounter";
import { PreviewWindow } from "./PreviewWindow";

// jsdom has no matchMedia, so the preview stays static and never loads Phaser.
test("the window frames the arena plate and one live preview under a decorative caption", () => {
  const { container } = render(
    <PreviewWindow config={encounterConfigOf("celestial")} phaseIndex={0} caption="Fight 6 of 6 - O3: Celestial" />,
  );
  expect(container.querySelectorAll("[data-phase-preview]")).toHaveLength(1);
  expect(container.querySelector("svg")).not.toBeNull();
  expect(screen.getByText("Fight 6 of 6 - O3: Celestial")).toHaveAttribute("aria-hidden", "true");
});
