import { useCallback, useEffect, useState } from "react";

export const useAsyncData = (loader, fallback) => {
  const [data, setData] = useState(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const nextData = await loader();
      setData(nextData);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load data.");
    } finally {
      setLoading(false);
    }
  }, [loader]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload, setData };
};
