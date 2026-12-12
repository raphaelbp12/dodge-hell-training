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

test("shows no toast and never calls back while there is no medal", () => {
  vi.useFakeTimers();
  const onDone = vi.fn();
  render(<MedalToast id={null} onDone={onDone} />);
  act(() => vi.advanceTimersByTime(10000));
  expect(onDone).not.toHaveBeenCalled();
  vi.useRealTimers();
});

test("a new medal restarts the four seconds and the old timer never fires", () => {
  vi.useFakeTimers();
  const onDone = vi.fn();
  const { rerender } = render(<MedalToast id={MEDALS[0].id} onDone={onDone} />);
  act(() => vi.advanceTimersByTime(3000));
  rerender(<MedalToast id={MEDALS[1].id} onDone={onDone} />);
  act(() => vi.advanceTimersByTime(3000));
  expect(onDone).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1000));
  expect(onDone).toHaveBeenCalledOnce();
  vi.useRealTimers();
});
