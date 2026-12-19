    // -------------------------------------------------------------------------
    // Picker component
    // -------------------------------------------------------------------------
    function useFavorites() {
      return React.useSyncExternalStore(favorites.subscribe, favorites.getSnapshot);
    }

    function useRecent() {
      return React.useSyncExternalStore(recent.subscribe, recent.getSnapshot);
    }

    function useProviderOrder() {
      return React.useSyncExternalStore(providerOrder.subscribe, providerOrder.getSnapshot);
    }

    function useEffortMemory() {
      return React.useSyncExternalStore(effortMemory.subscribe, effortMemory.getSnapshot);
    }

    function useEffortMemoryEnabled() {
      return React.useSyncExternalStore(effortMemoryEnabled.subscribe, effortMemoryEnabled.getSnapshot);
    }

    function useDirectoryState(directory) {
      const subscribe = React.useCallback(
        listener => (directory ? directory.store.subscribe(listener) : () => {}),
        [directory]
      );
      const getSnapshot = React.useCallback(
        () => (directory ? directory.store.getSnapshot() : EMPTY_STATE),
        [directory]
      );
      return React.useSyncExternalStore(subscribe, getSnapshot);
    }

