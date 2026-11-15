import { useCallback, useEffect, useRef, useState } from "react";
import { getLocalGames } from "../offline/offlineService";

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Addis_Ababa",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function historyDate(value = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;

  const parts = formatter.formatToParts(date);

  return ["year", "month", "day"]
    .map(type => parts.find(part => part.type === type).value)
    .join("-");
}

export default function useHouseHistory(id, apiUrl) {
  const [games, setGames] = useState([]);
  const [summary, setSummary] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const current = useRef({
    controller: null,
    offset: 0,
    busy: false,
    date: null,
    offline: null,
  });

  const request = useCallback(async (path, signal) => {
    const controller = new AbortController();
    const abort = () => controller.abort();

    if (signal?.aborted) abort();
    signal?.addEventListener("abort", abort, { once: true });

    const timer = setTimeout(abort, 20000);

    try {
      const response = await fetch(
        `${apiUrl}/games/house/${encodeURIComponent(id)}/${path}`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error(`History request failed: ${response.status}`);
      }

      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
  }, [id, apiUrl]);

  const refresh = useCallback(async () => {
    current.current.controller?.abort();

    const controller = new AbortController();
    const state = {
      controller,
      offset: 0,
      busy: true,
      date: historyDate(),
      offline: null,
    };

    current.current = state;

    setGames([]);
    setSummary(null);
    setHasMore(false);
    setLoading(true);
    setError("");

    try {
      if (!navigator.onLine) throw new Error("Offline");

      const [totals, page] = await Promise.all([
        request("history-summary", controller.signal),
        request(
          `history-page?date=${state.date}&offset=0`,
          controller.signal
        ),
      ]);

      if (!Array.isArray(totals) || !Array.isArray(page.games)) {
        throw new Error("Invalid history response");
      }

      if (current.current !== state) return;

      setSummary(totals);
      setGames(page.games);
      setHasMore(page.hasMore);
      state.offset = page.nextOffset;
    } catch {
      if (current.current !== state || controller.signal.aborted) return;

      try {
        const local = await getLocalGames(String(id));

        if (current.current !== state) return;

        const rows = Array.isArray(local) ? local : [];
        state.offline = rows;
        setGames(rows);

        setError(
          navigator.onLine
            ? "Live history could not load. Showing saved history; totals may be incomplete."
            : "Offline: showing saved history; totals may be incomplete."
        );
      } catch {
        if (current.current === state) {
          setError("History could not load. Please retry.");
        }
      }
    } finally {
      if (current.current === state) {
        state.busy = false;
        setLoading(false);
      }
    }
  }, [id, request]);

  const loadMore = useCallback(async () => {
    const state = current.current;

    if (state.busy || !state.controller || state.offline) return;

    state.busy = true;
    setLoading(true);
    setError("");

    try {
      const page = await request(
        `history-page?date=${state.date}&offset=${state.offset}`,
        state.controller.signal
      );

      if (current.current !== state) return;

      setGames(previous => {
        const seen = new Set(previous.map(game => String(game.id)));

        return [
          ...previous,
          ...page.games.filter(game => !seen.has(String(game.id))),
        ];
      });

      setHasMore(page.hasMore);
      state.offset = page.nextOffset;
    } catch {
      if (current.current === state) {
        setError("More history could not load. Please retry.");
      }
    } finally {
      if (current.current === state) {
        state.busy = false;
        setLoading(false);
      }
    }
  }, [request]);

  const fetchDay = useCallback(async (date, offset = 0) => {
    if (current.current.offline) {
      const rows = current.current.offline
        .filter(game => {
          const value =
            game.created_at ||
            game.finished_at ||
            game.started_at ||
            game.game_date ||
            game.date;

          return value && historyDate(value) === date;
        })
        .sort((a, b) =>
          new Date(b.created_at || b.game_date || b.date) -
          new Date(a.created_at || a.game_date || a.date)
        );

      return {
        games: rows.slice(offset, offset + 25),
        hasMore: rows.length > offset + 25,
        nextOffset: Math.min(offset + 25, rows.length),
      };
    }

    return request(
      `history-page?date=${encodeURIComponent(date)}&offset=${offset}`,
      current.current.controller?.signal
    );
  }, [request]);

  useEffect(() => () => {
    current.current.controller?.abort();
    current.current = { ...current.current, busy: false };
  }, [id]);

  return {
    games,
    summary,
    hasMore,
    loading,
    error,
    refresh,
    loadMore,
    fetchDay,
  };
}