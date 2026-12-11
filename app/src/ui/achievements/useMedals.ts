import { useCallback, useState } from "react";
import { AchievementStore } from "../../storage/achievements";
import type { AttemptRecord } from "../../storage/attempts";
import { earnedMedals, MEDAL_IDS } from "./medals";

/**
 * Owns the medal store. Medals the saved history already satisfies at load
 * are stored silently, so a returning player is not flooded with toasts.
 */
export function useMedals(initialRecords: readonly AttemptRecord[]) {
  const [store] = useState(() => {
    const created = new AchievementStore(() => window.localStorage, MEDAL_IDS);
    created.earn(earnedMedals(initialRecords), Date.now());
    return created;
  });
  const [earned, setEarned] = useState(() => store.earned());
  const [queue, setQueue] = useState<readonly string[]>([]);
  const record = useCallback(
    (records: readonly AttemptRecord[]) => {
      const fresh = store.earn(earnedMedals(records), Date.now());
      if (fresh.length === 0) return;
      setEarned(store.earned());
      setQueue((current) => [...current, ...fresh]);
    },
    [store],
  );
  const dismiss = useCallback(() => setQueue((current) => current.slice(1)), []);
  return { earned, toast: queue[0] ?? null, record, dismiss };
}
