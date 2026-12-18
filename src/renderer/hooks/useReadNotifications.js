import { useCallback, useState } from 'react';

const STORAGE_KEY = 'comdev-read-notifications';

function readStored() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function useReadNotifications() {
  const [readIds, setReadIds] = useState(readStored);

  const markAllRead = useCallback((ids) => {
    setReadIds((current) => {
      if (ids.every((id) => current.has(id))) return current;
      const next = new Set([...current, ...ids]);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // Read state is a convenience; the panel works without storage.
      }
      return next;
    });
  }, []);

  return { readIds, markAllRead };
}

export default useReadNotifications;
