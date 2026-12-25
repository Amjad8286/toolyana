import { useEffect, useState } from 'react';

/**
 * An address for a file in memory, let go when the file changes or leaves the page: `keepMs`
 * later, for one that another tab may still be reading.
 */
export function useBlobUrl(blob: Blob, keepMs = 0): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address must be let go again, which only an effect can see to
    setUrl(made);
    return () => void setTimeout(() => URL.revokeObjectURL(made), keepMs);
  }, [blob, keepMs]);
  return url;
}
