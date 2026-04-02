import { useSyncExternalStore } from "react";

type StoreApi<T> = {
  getState: () => T;
  subscribe: (listener: () => void) => () => void;
};

export function useVanillaStore<TState, TSlice>(
  store: StoreApi<TState>,
  selector: (state: TState) => TSlice,
): TSlice {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState()),
  );
}
