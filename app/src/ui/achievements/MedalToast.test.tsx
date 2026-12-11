import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { MEDALS } from "./medals";
import { MedalToast } from "./MedalToast";

test("announces one medal without focus and finishes after four seconds", () => {
  vi.useFakeTimers();
  const onDone = vi.fn();
  const medal = MEDALS[0];
  const { rerender } = render(<MedalToast id={medal.id} onDone={onDone} />);
  const status = screen.getByRole("status");
  expect(status).toHaveTextContent(`Medal earned${medal.name}${medal.description}`);
  expect(status.contains(document.activeElement)).toBe(false);
  act(() => vi.advanceTimersByTime(3999));
  expect(onDone).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(onDone).toHaveBeenCalledOnce();
  rerender(<MedalToast id={null} onDone={onDone} />);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  vi.useRealTimers();
});
