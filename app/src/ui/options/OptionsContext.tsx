import { createContext, useCallback, useContext, useState } from "react";
import { DEFAULT_GAME_OPTIONS, parseGameOptions, type GameOptions } from "../../game/config/options";
import { OPTIONS_STORAGE_KEY, StoredPreference } from "../../storage/stored-preference";

type Options = Readonly<{
  options: GameOptions;
  update: (change: (current: GameOptions) => GameOptions) => void;
}>;

export const OptionsContext = createContext<Options>({ options: DEFAULT_GAME_OPTIONS, update: () => {} });

export const useOptions = (): Options => useContext(OptionsContext);

/** The owner of the options, used once by `App`: every change is stored. */
export function useStoredOptions(): Options {
  const [store] = useState(
    () => new StoredPreference(() => window.localStorage, OPTIONS_STORAGE_KEY, parseGameOptions, DEFAULT_GAME_OPTIONS),
  );
  const [options, setOptions] = useState(() => store.get());
  const update = useCallback<Options["update"]>(
    (change) => {
      const next = change(store.get());
      store.set(next);
      setOptions(next);
    },
    [store],
  );
  return { options, update };
}
