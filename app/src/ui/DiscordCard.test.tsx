import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { DiscordCard } from "./DiscordCard";

test("the card shows its text and the Discord link", () => {
  render(<DiscordCard />);
  expect(
    screen.getByText("Found a bug or have a suggestion? Tell us on Discord."),
  ).toBeVisible();
  expect(
    screen
      .getByRole("link", {
        name: "Join our Discord to report bugs and send suggestions",
      })
      .getAttribute("href"),
  ).toBe("https://discord.gg/9eyDU3tEYE");
});
