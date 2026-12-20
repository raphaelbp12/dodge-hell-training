import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ModalDialog } from "./ModalDialog";

afterEach(() => vi.restoreAllMocks());

test("opens a labelled modal, reports the opener and closes before the follow-up", () => {
  const calls: string[] = [];
  HTMLDialogElement.prototype.showModal = function () {
    calls.push("show");
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    calls.push("close");
    this.removeAttribute("open");
  };
  const { unmount } = render(
    <ModalDialog
      aria-labelledby="t"
      onShow={(_, opener) => {
        calls.push(opener === document.body ? "shown from body" : "shown");
        return () => calls.push("after");
      }}
    >
      <h2 id="t">Title</h2>
    </ModalDialog>,
  );
  expect(screen.getByRole("dialog", { name: "Title" })).toHaveAttribute("open");
  unmount();
  expect(calls).toEqual(["show", "shown from body", "close", "after"]);
});
