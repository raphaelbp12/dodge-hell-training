import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { PageFooter } from "./PageFooter";

test("the page footer holds the changelog and the reference links", () => {
  render(<PageFooter />);
  expect(screen.getByRole("heading", { name: "Changelog" })).toBeVisible();
  expect(screen.getByRole("navigation", { name: "References" })).toBeVisible();
});
