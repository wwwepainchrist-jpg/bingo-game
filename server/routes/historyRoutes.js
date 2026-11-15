const express = require("express");
const pool = require("../db");
const router = express.Router();

const timestamp = `COALESCE(
  CASE WHEN pg_typeof(created_at)::text = 'timestamp without time zone'
    THEN created_at AT TIME ZONE 'UTC'
    ELSE created_at::timestamptz END,
  CASE WHEN pg_typeof(game_date)::text = 'timestamp without time zone'
    THEN game_date AT TIME ZONE 'UTC'
    ELSE game_date::timestamptz END
)`;

// Complete daily totals, independent of game-history pages.
router.get("/house/:id/history-summary", async (req, res) => {
  try {
    const result = await pool.query(`
      WITH base AS (
        SELECT
          (${timestamp} AT TIME ZONE 'Africa/Addis_Ababa')::date AS day,
          COALESCE(cards_sold, 0)::numeric AS cards,
          COALESCE(NULLIF(bet, 0), 50)::numeric
            * COALESCE(cards_sold, 0) AS gross,
          COALESCE(
            house_commission::numeric,
            COALESCE(NULLIF(bet, 0), 50)::numeric
              * COALESCE(cards_sold, 0)
              * COALESCE(NULLIF(commission, 0), 15)::numeric / 100
          ) AS earned
        FROM games
        WHERE house_id = $1
      )
      SELECT
        to_char(day, 'YYYY-MM-DD') AS date,
        COUNT(*)::integer AS games,
        SUM(cards) AS cards,
        SUM(earned) AS net,
        SUM(
          CASE WHEN gross - earned > 0
            THEN mod(10 - mod(gross - earned, 10), 10)
            ELSE 0
          END
        ) AS extra
      FROM base
      WHERE day IS NOT NULL
      GROUP BY day
      ORDER BY day DESC
    `, [req.params.id]);

    res.json(result.rows.map(row => ({
      ...row,
      games: Number(row.games),
      cards: Number(row.cards),
      net: Number(row.net),
      extra: Number(row.extra),
    })));
  } catch (error) {
    console.error("History summary failed:", error);
    res.status(500).json({ error: "Could not load history totals." });
  }
});

// One selected day's games, in pages of 25.
router.get("/house/:id/history-page", async (req, res) => {
  const { date } = req.query;
  const offset = Number(req.query.offset ?? 0);
  const limit = 25;
  const parsed = typeof date === "string"
    ? new Date(`${date}T00:00:00Z`)
    : null;

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date || "") ||
    !parsed ||
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    return res.status(400).json({ error: "Invalid date or offset." });
  }

  try {
    const result = await pool.query(`
      SELECT
        id, game_id, house_id, cashier_id, bet, prize, commission,
        cards_sold, house_commission, voice_mode,
        winning_pattern_count, status, game_date, created_at
      FROM games
      WHERE house_id = $1
        AND ${timestamp} >= (
          $2::date::timestamp AT TIME ZONE 'Africa/Addis_Ababa'
        )
        AND ${timestamp} < (
          ($2::date + 1)::timestamp AT TIME ZONE 'Africa/Addis_Ababa'
        )
      ORDER BY ${timestamp} DESC, id DESC
      LIMIT $3 OFFSET $4
    `, [req.params.id, date, limit + 1, offset]);

    const games = result.rows.slice(0, limit);

    res.json({
      games,
      hasMore: result.rows.length > limit,
      nextOffset: offset + games.length,
    });
  } catch (error) {
    console.error("History page failed:", error);
    res.status(500).json({ error: "Could not load game history." });
  }
});

module.exports = router;