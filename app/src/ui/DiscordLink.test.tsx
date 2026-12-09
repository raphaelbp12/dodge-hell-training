import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { DISCORD_INVITE_URL, DiscordLink } from "./DiscordLink";

const NAME = "Join our Discord to report bugs and send suggestions";

test("the Discord link points to the invitation and opens a new tab safely", () => {
  render(<DiscordLink />);
  const link = screen.getByRole("link", { name: NAME });
  expect(DISCORD_INVITE_URL).toBe("https://discord.gg/9eyDU3tEYE");
  expect(link.getAttribute("href")).toBe(DISCORD_INVITE_URL);
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toContain("noopener");
  expect(link.getAttribute("rel")).toContain("noreferrer");
  expect(link).toHaveTextContent("Join our Discord");
});

test("the Discord symbol is hidden from assistive technology", () => {
  render(<DiscordLink />);
  const svg = screen.getByRole("link").querySelector("svg");
  expect(svg?.getAttribute("aria-hidden")).toBe("true");
});
