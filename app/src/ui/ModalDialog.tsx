import { useEffect, useEffectEvent, useRef, type ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"dialog"> & {
  "aria-labelledby": string;
  /** Runs after opening, with what had the focus before; its result runs after closing. */
  onShow?: (dialog: HTMLDialogElement, opener: Element | null) => void | (() => void);
};

/** A native dialog that is modal for as long as it is mounted. */
export function ModalDialog({ onShow, ...props }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = useEffectEvent((element: HTMLDialogElement, opener: Element | null) => onShow?.(element, opener));
  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    // Some environments (jsdom) have no `showModal`: the `open` attribute still shows the dialog.
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    const closed = shown(element, opener);
    return () => {
      if (typeof element.close === "function") element.close();
      else element.removeAttribute("open");
      closed?.();
    };
  }, []);
  return <dialog ref={dialog} {...props} />;
}
