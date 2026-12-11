import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { SegmentSelect } from "./SegmentSelect";
import type { Segment } from "./study";

const segment = (id: string, label: string): Segment => ({
  id,
  ref: { phaseId: id, subPhaseId: null },
  label,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  durationSeconds: null,
});
const segments = [segment("phase-1", "Phase 1"), segment("phase-2", "Phase 2")];

test("lists the segments by label and reports the chosen id", async () => {
  const onChange = vi.fn<(segmentId: string) => void>();
  render(<SegmentSelect label="Segment" segments={segments} value="phase-1" onChange={onChange} />);
  const select = screen.getByRole("combobox", { name: "Segment" });
  expect(select).toHaveValue("phase-1");
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Phase 1", "Phase 2"]);
  await userEvent.selectOptions(select, "Phase 2");
  expect(onChange).toHaveBeenCalledWith("phase-2");
});

test("keeps a value no segment has, marked unknown", () => {
  render(<SegmentSelect label="Segment" segments={segments} value="gone" onChange={vi.fn()} />);
  expect(screen.getByRole("combobox", { name: "Segment" })).toHaveValue("gone");
  expect(screen.getByRole("option", { name: "gone (unknown)" })).toBeInTheDocument();
});
