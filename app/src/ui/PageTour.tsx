import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./PageTour.module.css";

export const PAGE_TOUR_SECONDS = 5;

const MESSAGES = [
  { page: "challenge", text: "Try to beat yourself in the Challenges." },
  { page: "replays", text: "Watch your best runs and share them with friends." },
  { page: "training", text: "Practise as much as you want: pick the phases and loop them." },
] as const;

type TourPage = (typeof MESSAGES)[number]["page"];

/** Centre of each explained tab, in px from the bar's left edge. */
function tabCentres(bar: HTMLElement): Record<TourPage, number> {
  const left = bar.getBoundingClientRect().left;
  const centre = (page: TourPage) => {
    const box = document.querySelector(`[data-page="${page}"]`)?.getBoundingClientRect();
    return box ? box.left + box.width / 2 - left : 0;
  };
  return { challenge: centre("challenge"), replays: centre("replays"), training: centre("training") };
}

/** Says what each tab is for, one at a time, with a trail back to the tab (DC-V64-15). */
export function PageTour({ onOpen }: { onOpen: (page: TourPage) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  /** Remounts the honey line, so it starts from empty after a pause. */
  const [resumes, setResumes] = useState(0);
  const [centres, setCentres] = useState<Record<TourPage, number> | null>(null);
  const paused = hovered || focused;
  const { page, text } = MESSAGES[index];

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % MESSAGES.length), PAGE_TOUR_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [index, paused]);

  useLayoutEffect(() => {
    const element = bar.current!;
    const measure = () => setCentres(tabCentres(element));
    measure();
    void document.fonts?.ready.then(measure);
    // The bar's width follows the window and <main>'s scrollbar, and both move the tabs.
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={bar}
      className={styles.bar}
      data-page-tour
      style={
        {
          "--tab": `${centres?.[page] ?? 0}px`,
          "--anchor": `${centres?.replays ?? 0}px`,
          "--seconds": `${PAGE_TOUR_SECONDS}s`,
        } as CSSProperties
      }
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        if (!focused) setResumes((n) => n + 1);
      }}
    >
      {centres && (
        <>
          <span className={styles.trail} data-tour-trail aria-hidden="true" />
          <span className={styles.arrow} data-tour-arrow aria-hidden="true" />
        </>
      )}
      <div className={styles.message}>
        <button
          type="button"
          // A mouse press must not leave focus behind, or the rotation would stay paused.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onOpen(page)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            if (!hovered) setResumes((n) => n + 1);
          }}
        >
          {text}
        </button>
        <span
          key={`${index}-${resumes}`}
          className={styles.line}
          style={paused ? { animationPlayState: "paused" } : undefined}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
