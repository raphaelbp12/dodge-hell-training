import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Footer } from "./Footer";

test("the footer links to the video tagger", () => {
  render(<Footer />);
  const link = screen.getByRole("link", { name: "Video tagger" });
  expect(link.getAttribute("href")).toBe("?tagger=1");
});

// On itch.io the game runs inside an iframe: a link that navigates in place
// replaces the game (GitHub refuses to load in a frame; the tagger has no way back).
test("every footer link opens in a new tab", () => {
  render(<Footer />);
  const links = screen.getAllByRole("link");
  expect(links.length).toBeGreaterThanOrEqual(4);
  for (const link of links) {
    expect(link.getAttribute("target"), link.textContent ?? "").toBe("_blank");
    expect(link.getAttribute("rel"), link.textContent ?? "").toBe("noopener noreferrer");
  }
});
