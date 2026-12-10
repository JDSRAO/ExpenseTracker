import { useCallback, useEffect, useState } from "react";

export function useRepositoryData<T>(
  load: () => Promise<T>,
  refreshKey = 0,
): {
  data: T | null;
  loading: boolean;
  error: string;
  retry: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const execute = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await load());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The local data could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [load, refreshKey]);

  useEffect(() => {
    void execute();
  }, [execute]);

  return { data, loading, error, retry: () => void execute() };
}
