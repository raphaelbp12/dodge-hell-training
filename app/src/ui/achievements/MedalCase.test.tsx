import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { MedalCase } from "./MedalCase";
import { MEDALS } from "./medals";

test("lists every medal, the earned one with its date and the rest as locked", () => {
  const first = MEDALS[0];
  render(<MedalCase earned={[{ id: first.id, earnedAt: Date.UTC(2026, 11, 12, 12) }]} />);
  expect(screen.getByText(`1 of ${MEDALS.length} earned`)).toBeInTheDocument();
  const entries = screen.getAllByRole("listitem");
  expect(entries).toHaveLength(MEDALS.length);
  expect(entries[0]).toHaveTextContent(first.name);
  expect(entries[0]).toHaveTextContent("2026");
  expect(entries[0]).not.toHaveTextContent("(locked)");
  expect(screen.getAllByText("(locked)")).toHaveLength(MEDALS.length - 1);
  for (const medal of MEDALS) expect(screen.getByText(medal.description)).toBeInTheDocument();
});

test("an unknown earned id counts for nothing", () => {
  render(<MedalCase earned={[{ id: "retired-medal", earnedAt: 1 }]} />);
  expect(screen.getByText(`0 of ${MEDALS.length} earned`)).toBeInTheDocument();
});

test("locked medals show no date and a full case shows none as locked", () => {
  const when = Date.UTC(2026, 11, 12, 12);
  const { container, rerender } = render(<MedalCase earned={[{ id: MEDALS[0].id, earnedAt: when }]} />);
  expect(container.querySelectorAll("li")[1]).not.toHaveTextContent("2026");
  rerender(<MedalCase earned={MEDALS.map(({ id }) => ({ id, earnedAt: when }))} />);
  expect(screen.getByText(`${MEDALS.length} of ${MEDALS.length} earned`)).toBeInTheDocument();
  expect(screen.queryByText("(locked)")).toBeNull();
});
