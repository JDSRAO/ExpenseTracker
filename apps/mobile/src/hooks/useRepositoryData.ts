import { classifyRecoveryError, type RecoveryInfo } from "@expense/database";
import { useCallback, useEffect, useRef, useState } from "react";

export function useRepositoryData<T>(
  load: () => Promise<T>,
  refreshKey = 0,
): {
  data: T | null;
  loading: boolean;
  error: string;
  recovery: RecoveryInfo | null;
  retry: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recovery, setRecovery] = useState<RecoveryInfo | null>(null);
  const executePromise = useRef<Promise<void> | null>(null);
  const execute = useCallback(async () => {
    if (executePromise.current !== null) return executePromise.current;
    setLoading(true);
    setError("");
    setRecovery(null);
    const promise = (async () => {
      try {
        setData(await load());
      } catch (cause) {
        const recoveryInfo = classifyRecoveryError(cause);
        setRecovery(recoveryInfo);
        setError(recoveryInfo.description);
        console.error("Local data load failed", recoveryInfo.details);
      } finally {
        setLoading(false);
        executePromise.current = null;
      }
    })();
    executePromise.current = promise;
    return promise;
  }, [load, refreshKey]);

  useEffect(() => {
    void execute();
  }, [execute]);

  const retry = useCallback(() => {
    void execute();
  }, [execute]);

  return { data, loading, error, recovery, retry };
}
