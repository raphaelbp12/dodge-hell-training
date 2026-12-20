import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PageTour, PAGE_TOUR_SECONDS } from "./PageTour";

const CHALLENGE = "Try to beat yourself in the Challenges.";
const REPLAYS = "Watch your best runs and share them with friends.";
const TRAINING = "Practise as much as you want: pick the phases and loop them.";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const wait = (seconds: number) => act(() => void vi.advanceTimersByTime(seconds * 1000));
const shows = (text: string) => screen.getByRole("button", { name: text });
const bar = () => screen.getByRole("button").closest("[data-page-tour]")!;

test("each message stays 5 seconds, in order, and wraps around", () => {
  expect(PAGE_TOUR_SECONDS).toBe(5);
  render(<PageTour onOpen={() => {}} />);
  shows(CHALLENGE);
  wait(4.9);
  shows(CHALLENGE);
  wait(0.1);
  shows(REPLAYS);
  wait(5);
  shows(TRAINING);
  wait(5);
  shows(CHALLENGE);
});

test.each([
  ["the pointer", () => fireEvent.mouseEnter(bar()), () => fireEvent.mouseLeave(bar())],
  ["keyboard focus", () => fireEvent.focus(screen.getByRole("button")), () => fireEvent.blur(screen.getByRole("button"))],
])("%s on the bar pauses the rotation, then the message gets a full 5 seconds", (_, enter, leave) => {
  render(<PageTour onOpen={() => {}} />);
  wait(4);
  enter();
  wait(60);
  shows(CHALLENGE);
  leave();
  wait(4.9);
  shows(CHALLENGE);
  wait(0.1);
  shows(REPLAYS);
});

test("a click opens the explained tab", () => {
  const onOpen = vi.fn();
  render(<PageTour onOpen={onOpen} />);
  wait(5);
  fireEvent.click(shows(REPLAYS));
  expect(onOpen).toHaveBeenCalledWith("replays");
});

test("a mouse press does not take focus, so leaving resumes the rotation", () => {
  render(<PageTour onOpen={() => {}} />);
  expect(fireEvent.mouseDown(shows(CHALLENGE))).toBe(false);
});
