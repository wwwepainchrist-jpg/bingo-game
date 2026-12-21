const express = require("express");
const router = express.Router();
const pool = require("../db");
router.use(require("./historyRoutes"));
let io;

function setSocketIO(socketIO) {
  io = socketIO;
}
// =======================
// SAVE NEW GAME & SOLD CARTELAS
// =======================
// =======================
// SAVE NEW GAME & SOLD CARTELAS
// =======================
// =======================
// SAVE NEW GAME & SOLD CARTELAS
// =======================
router.post("/", async (req, res) => {
  console.time("TOTAL GAME SAVE");

  console.log("🔥 /api/games ROUTE ENTERED");

  const { game, cashierId, soldCartelas } = req.body;

  console.log("🔥 BODY RECEIVED");
  console.log("game:", game);
  console.log("cashierId:", cashierId);
  console.log("soldCartelas count:", soldCartelas?.length);

  const client = await pool.connect();

  try {
    console.log("🔥 ENTERED TRY");

    const cartelaIds = (soldCartelas || []).map((cartela) =>
      String(
        typeof cartela === "object"
          ? cartela.id
          : cartela
      )
    );

    console.log(
      "🔥 CARTELA IDS PREPARED:",
      cartelaIds.length
    );

    const houseCommission =
      (
        Number(game.bet) *
        Number(game.cardsSold) *
        Number(game.commission)
      ) / 100;

    console.log(
      "🔥 HOUSE COMMISSION CALCULATED:",
      houseCommission
    );

    // =====================================================
    // START TRANSACTION
    // =====================================================

    await client.query("BEGIN");

    console.log("🔥 TRANSACTION STARTED");

    // =====================================================
    // 1. DEDUCT HOUSE PACKAGE FIRST
    // =====================================================

    console.time("HOUSE UPDATE");

    const houseResult = await client.query(
      `
      UPDATE houses
      SET remaining_package =
          remaining_package - $1
      WHERE id = $2::integer
        AND remaining_package >= $1
      RETURNING id, remaining_package
      `,
      [
        Number(game.commissionDeducted),
        Number(game.house)
      ]
    );

    console.timeEnd("HOUSE UPDATE");

    if (houseResult.rows.length === 0) {
      throw new Error(
        "Not enough remaining package"
      );
    }

    console.log(
      "✅ HOUSE PACKAGE UPDATED:",
      houseResult.rows[0]
    );

    // =====================================================
    // 2. INSERT GAME
    // =====================================================

    console.time("GAME INSERT");

    const gameResult = await client.query(
      `
     INSERT INTO games
(
  game_id,
  house_id,
  cashier_id,
  bet,
  prize,
  commission,
  cards_sold,
  house_commission,
  voice_mode,
  winning_pattern_count
)
VALUES
(
  $1,
  $2,
  $3,
  $4,
  $5,
  $6,
  $7,
  $8,
  $9,
  $10
)
      RETURNING
        id,
        game_id,
        house_id,
        cashier_id,
        bet,
        prize,
        commission,
        cards_sold,
        house_commission,
        voice_mode,
        winning_pattern_count,
        status
      `,
    [
  String(game.id),
  String(game.house),
  String(game.cashier),
  Number(game.bet),
  Number(game.prize),
  Number(game.commission),
  Number(game.cardsSold),
  Number(houseCommission),
  game.voiceMode || "recorded",

  // 🔒 LOCK WINNING PATTERN REQUIREMENT FOR THIS GAME
  Math.min(
    10,
    Math.max(
      1,
      Number(game.winningPatternCount) || 1
    )
  )
]
    );

    console.timeEnd("GAME INSERT");

    const savedGame = gameResult.rows[0];

    console.log(
      "✅ GAME INSERTED:",
      savedGame.game_id
    );

    // =====================================================
    // 3. INSERT SOLD CARTELAS
    // =====================================================

    if (cartelaIds.length > 0) {

      console.time("CARTELA INSERT");

      await client.query(
        `
        INSERT INTO sold_cartelas
        (
          game_id,
          cartela_id
        )
        SELECT
          $1,
          unnest($2::text[])
        `,
        [
          String(game.id),
          cartelaIds
        ]
      );

      console.timeEnd("CARTELA INSERT");

      console.log(
        "✅ CARTELAS INSERTED:",
        cartelaIds.length
      );
    }

    // =====================================================
    // COMMIT
    // =====================================================
const cardsResult = await client.query(
  `SELECT c.id, c.serial, c.numbers
   FROM sold_cartelas sc
   INNER JOIN cartelas c
     ON c.id::text = sc.cartela_id::text
   WHERE sc.game_id::text = $1
   ORDER BY c.id ASC`,
  [String(game.id)]
);

const authenticSoldCartelas = cardsResult.rows.map(card => ({
  id: String(card.id),
  cartela_id: String(card.id),
  serial: card.serial,
  numbers:
    typeof card.numbers === "string"
      ? JSON.parse(card.numbers)
      : card.numbers,
}));
    await client.query("COMMIT");

    console.log("✅ TRANSACTION COMMITTED");

    console.log(
      "✅ GAME SAVED:",
      savedGame.game_id
    );

    res.json({
  success: true,
  game: savedGame,
  soldCartelas: authenticSoldCartelas,
});

  } catch (err) {

    // =====================================================
    // ROLLBACK
    // =====================================================

    try {
      await client.query("ROLLBACK");
      console.log("↩️ TRANSACTION ROLLED BACK");
    } catch (rollbackErr) {
      console.error(
        "❌ ROLLBACK ERROR:",
        rollbackErr.message
      );
    }

    console.error(
      "❌ ERROR SAVING GAME:",
      err
    );

    res.status(500).json({
      success: false,
      error: err.message
    });

  } finally {

    client.release();

    console.timeEnd("TOTAL GAME SAVE");
  }
});
// =======================
// GET ALL GAMES
// =======================
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM games ORDER BY game_date DESC"
    );

    res.json(result.rows);

  } catch (err) {
    console.error(err);

    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});


// ============================================================
// GET GAMES FOR ONE HOUSE + ONE SPECIFIC DATE
// Used by House Dashboard Detailed Previous History
// ============================================================
router.get("/house/:id/date/:date", async (req, res) => {
  try {
    const { id, date } = req.params;

    const result = await pool.query(
      `
      SELECT
        id,
        game_id,
        house_id,
        cashier_id,
        bet,
        prize,
        commission,
        cards_sold,
        house_commission,
        voice_mode,
        winning_pattern_count,
        status,
        game_date,
        created_at
      FROM games
      WHERE house_id = $1
        AND DATE(game_date AT TIME ZONE 'Africa/Addis_Ababa') = $2
      ORDER BY game_date DESC
      `,
      [id, date]
    );

    console.log(
      `🏠 HOUSE ${id} → ${result.rows.length} games for ${date}`
    );

    res.json(result.rows);

  } catch (err) {
    console.error(
      "❌ ERROR FETCHING HOUSE GAMES BY DATE:",
      err
    );

    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});
// =======================
// GET GAMES BY HOUSE
// =======================
router.get("/house/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
      SELECT
        id,
        game_id,
        house_id,
        cashier_id,
        bet,
        prize,
        commission,
        cards_sold,
        house_commission,
        voice_mode,
        winning_pattern_count,
        status,
        game_date,
        created_at
      FROM games
      WHERE house_id = $1
      ORDER BY game_date DESC
      `,
      [id]
    );

    console.log(
      `🏠 HOUSE ${id} → ${result.rows.length} games loaded`
    );

    res.json(result.rows);

  } catch (err) {
    console.error(
      "❌ ERROR FETCHING HOUSE GAMES:",
      err
    );

    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});



// ============================================================
// 🏆 GET LAST 3 PREVIOUS PRIZES
// Returns only the small amount of data needed by BingoGame
// ============================================================
router.get("/recent-prizes", async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(Number(req.query.limit) || 3, 1),
      3
    );

    const excludeGameId = req.query.excludeGameId || null;

    const result = await pool.query(
      `
      SELECT
        id,
        game_id,
        prize,
        game_date,
        created_at
      FROM games
      WHERE prize > 0
        AND ($1::text IS NULL OR game_id::text <> $1::text)
      ORDER BY COALESCE(game_date, created_at) DESC
      LIMIT $2
      `,
      [excludeGameId, limit]
    );

    res.json({
      success: true,
      prizes: result.rows
    });

  } catch (err) {
    console.error("❌ FAILED TO LOAD RECENT PRIZES:", err);

    res.status(500).json({
      success: false,
      error: "Failed to load recent prizes"
    });
  }
});
// =======================
// GET ACTIVE GAME BY CASHIER
// =======================
// GET ACTIVE GAME BY GAME ID (Lightweight)
// =======================
router.get("/active/:gameId", async (req, res) => {
  try {
    const { gameId } = req.params;

    console.log("🔥 ACTIVE GAME REQUEST:", gameId);

    // ✅ SAFE: Use SELECT * so we don't break on column name mismatches
  const result = await pool.query(
  `
  SELECT
    id,
    game_id,
    house_id,
    cashier_id,
    bet,
    prize,
    commission,
    cards_sold,
    house_commission,
    voice_mode,
    winning_pattern_count,
    status,
    game_date,
    created_at
  FROM games
  WHERE game_id = $1
  LIMIT 1
  `,
  [gameId]
);

    if (result.rows.length === 0) {
      console.log("❌ GAME NOT FOUND:", gameId);
      return res.status(404).json({ error: "Game not found", gameId });
    }

    const game = result.rows[0];

    console.log("✅ EXACT GAME FOUND:", game.game_id);

    // ✅ STRIP heavy fields here (JavaScript side) — prevents sending cartela matrices
   // if this also grows large

    const calledResult = await pool.query(
      `SELECT ball FROM called_balls WHERE game_id = $1 ORDER BY id ASC`,
      [game.id]
    );

    const calledNumbers = calledResult.rows.map(row => row.ball);

    console.log("🎱 CALLED BALLS FOR:", game.game_id, calledNumbers);

    res.json({
      ...game,
      calledNumbers
    });

  } catch (err) {
    console.error("ACTIVE GAME ERROR:", err);
    res.status(500).json({ error: err.message });
  }
});
router.post("/:gameId/call-number", async (req, res) => {
  const requestStart = performance.now();

  try {
    const { gameId } = req.params;
    const { ball } = req.body;

    if (!gameId || !ball) {
      return res.status(400).json({
        success: false,
        error: "gameId and ball are required"
      });
    }

    console.log("➡️ REQUEST: POST /call-number", {
      gameId,
      ball
    });

    // =========================================================
    // FIND GAME + INSERT BALL — ONE DATABASE QUERY
    // =========================================================

    const dbStart = performance.now();

    const result = await pool.query(
      `
      WITH target_game AS (
        SELECT id
        FROM games
        WHERE game_id = $1
        LIMIT 1
      ),

      inserted AS (
        INSERT INTO called_balls (game_id, ball)
        SELECT id, $2
        FROM target_game
        ON CONFLICT (game_id, ball)
        DO NOTHING
        RETURNING id, game_id, ball
      )

      SELECT
        target_game.id AS database_game_id,
        inserted.id AS called_ball_id,
        inserted.game_id,
        inserted.ball
      FROM target_game
      LEFT JOIN inserted ON true
      `,
      [gameId, ball]
    );

    const dbTime = performance.now() - dbStart;

    // =========================================================
    // GAME NOT FOUND
    // =========================================================

    if (result.rows.length === 0) {
      console.error("❌ GAME NOT FOUND:", gameId);

      return res.status(404).json({
        success: false,
        error: "Game not found",
        gameId
      });
    }

    const row = result.rows[0];

    // =========================================================
    // DUPLICATE BALL
    // =========================================================

    if (!row.called_ball_id) {
      console.log(
        `⚠️ DUPLICATE BALL: ${ball} | GAME: ${gameId}`
      );

      return res.json({
        success: true,
        duplicate: true,
        gameId,
        ball
      });
    }

    // =========================================================
    // DATABASE SUCCESS
    // =========================================================

    console.log(
      `✅ BALL SAVED: ${ball} | GAME: ${gameId} | DB: ${dbTime.toFixed(2)}ms`
    );

    // =========================================================
    // BROADCAST TO EVERY CLIENT IN THIS GAME
    // =========================================================

   io.to(`game:${gameId}`).emit("number-called", {
  gameId,
  ball: row.ball
});

    console.log(
      `📡 NUMBER BROADCAST: ${ball} | GAME: ${gameId}`
    );

    // =========================================================
    // RESPONSE TO CALLER
    // =========================================================

    const totalTime = (
      performance.now() - requestStart
    ).toFixed(2);

    console.log(
      `🚀 CALL-NUMBER COMPLETE: ${ball} | ${totalTime}ms`
    );

    return res.json({
      success: true,
      duplicate: false,
      gameId,
      ball: row.ball,
      calledBallId: row.called_ball_id
    });

  } catch (err) {

    console.error(
      "❌ CALL-NUMBER ERROR:",
      err
    );

    return res.status(500).json({
      success: false,
      error: err.message
    });
  }
});


router.get("/:gameId/winner-history/scan", async (req, res) => {
  try {
    const { gameId } = req.params;

    // 1. Find the game and its winning rules.
    const gameResult = await pool.query(
      `SELECT id, game_id, winning_pattern_count
       FROM games
       WHERE game_id::text = $1
       LIMIT 1`,
      [String(gameId)]
    );

    if (!gameResult.rows.length) {
      return res.status(404).json({
        success: false,
        error: "Game not found",
      });
    }

    const game = gameResult.rows[0];

    const fullHouseRequired =
      String(game.winning_pattern_count).toUpperCase() ===
      "FULL_HOUSE";

    const requiredPatterns = fullHouseRequired
      ? null
      : Math.max(1, Number(game.winning_pattern_count) || 1);

    // 2. Load sold cartelas.
    const soldResult = await pool.query(
      `SELECT c.id, c.serial, c.numbers
       FROM sold_cartelas sc
       JOIN cartelas c
         ON c.id::text = sc.cartela_id::text
       WHERE sc.game_id::text = $1
       ORDER BY c.id ASC`,
      [String(gameId)]
    );

    // 3. Load called balls in their actual call order.
    const ballsResult = await pool.query(
      `SELECT ball
       FROM called_balls
       WHERE game_id = $1
       ORDER BY id ASC`,
      [game.id]
    );

    const calledBalls = ballsResult.rows.map((row) => row.ball);
    const letters = ["B", "I", "N", "G", "O"];
    const newlySaved = [];

    const getNumber = (cell) => {
      if (String(cell).trim().toUpperCase() === "FREE") {
        return null;
      }

      const number = parseInt(
        String(cell).trim().split(/\s+/).pop(),
        10
      );

      return Number.isFinite(number) ? number : null;
    };

    const isMarked = (cell, calledSet) => {
      if (String(cell).trim().toUpperCase() === "FREE") {
        return true;
      }

      const number = getNumber(cell);

      return number !== null && calledSet.has(number);
    };

    // Return completed patterns AND their exact cell coordinates.
    function getCompletedPatterns(board, calledSet) {
      const patterns = [];

      const addPattern = (name, cells) => {
        if (cells.every(([r, c]) => isMarked(board[r][c], calledSet))) {
          patterns.push({ name, cells });
        }
      };

      // Horizontal lines.
      for (let r = 0; r < 5; r++) {
        addPattern(
          "HORIZONTAL",
          [0, 1, 2, 3, 4].map((c) => [r, c])
        );
      }

      // Vertical lines.
      for (let c = 0; c < 5; c++) {
        addPattern(
          "VERTICAL",
          [0, 1, 2, 3, 4].map((r) => [r, c])
        );
      }

      // Both diagonals.
      addPattern(
        "DIAGONAL",
        [0, 1, 2, 3, 4].map((i) => [i, i])
      );

      addPattern(
        "DIAGONAL",
        [0, 1, 2, 3, 4].map((i) => [i, 4 - i])
      );

      // Four outer corners.
      addPattern("FOUR_CORNERS", [
        [0, 0],
        [0, 4],
        [4, 0],
        [4, 4],
      ]);

      // Four corners around FREE.
      addPattern("FOUR_CORNERS_NEAR_STAR", [
        [1, 1],
        [1, 3],
        [3, 1],
        [3, 3],
      ]);

      // Full house.
      const fullHouse = board.every((row) =>
        row.every((cell) => isMarked(cell, calledSet))
      );

      if (fullHouse) {
        patterns.push({
          name: "FULL_HOUSE",
          cells: board.flatMap((row, r) =>
            row.map((_, c) => [r, c])
          ),
        });
      }

      return { patterns, fullHouse };
    }

    // 4. Find the first winning call for every sold cartela.
    for (const cartela of soldResult.rows) {
      let numbers = cartela.numbers;

      try {
        if (typeof numbers === "string") {
          numbers = JSON.parse(numbers);
        }
      } catch (error) {
        console.error("Invalid cartela JSON:", cartela.id, error);
        continue;
      }

      if (
        !numbers ||
        !letters.every(
          (letter) =>
            Array.isArray(numbers[letter]) &&
            numbers[letter].length === 5
        )
      ) {
        console.error("Skipping invalid cartela:", cartela.id);
        continue;
      }

      const matrix = Array.from({ length: 5 }, (_, r) =>
        letters.map((letter, c) =>
          r === 2 && c === 2
            ? "FREE"
            : `${letter} ${numbers[letter][r]}`
        )
      );

      const calledSet = new Set();
      let winner = null;

      for (let i = 0; i < calledBalls.length; i++) {
        const ballNumber = getNumber(calledBalls[i]);

        if (ballNumber !== null) {
          calledSet.add(ballNumber);
        }

        const result = getCompletedPatterns(matrix, calledSet);

        const isWinner = fullHouseRequired
          ? result.fullHouse
          : result.patterns.length >= requiredPatterns;

        if (isWinner) {
          // Use the patterns completed at the winning call.
          const selectedPatterns = fullHouseRequired
            ? result.patterns.filter((p) => p.name === "FULL_HOUSE")
            : result.patterns.slice(0, requiredPatterns);

          const winningCells = [
            ...new Map(
              selectedPatterns
                .flatMap((pattern) => pattern.cells)
                .map(([r, c]) => [`${r}-${c}`, [r, c]])
            ).values(),
          ];

          const winningNumbers = [
            ...new Set(
              winningCells
                .map(([r, c]) => getNumber(matrix[r][c]))
                .filter((n) => n !== null)
            ),
          ];

          winner = {
            id: String(cartela.id),
            serial: cartela.serial,
            callCount: i + 1,
            pattern: selectedPatterns
              .map((p) => p.name)
              .join(", "),
            matrix,
            calledNumbers: [...calledSet],
            winningNumbers,
            winningCells,
          };

          break;
        }
      }

      if (!winner) continue;

      // 5. Save the winner once per game and cartela.
      // Existing records are not overwritten by this INSERT.
      const saved = await pool.query(
        `INSERT INTO winner_cartela_history
           (game_id, cartela_id, call_count, pattern, matrix)
         VALUES ($1, $2, $3, $4, $5::jsonb)
         ON CONFLICT (game_id, cartela_id) DO NOTHING
         RETURNING id`,
        [
          String(game.game_id),
          winner.id,
          winner.callCount,
          winner.pattern,
          JSON.stringify(winner.matrix),
        ]
      );

      if (saved.rows.length) {
        newlySaved.push(winner);
      }
    }

    // 6. Load persistent history.
    const historyResult = await pool.query(
      `SELECT id, game_id, cartela_id, call_count, pattern,
              matrix, created_at
       FROM winner_cartela_history
       WHERE game_id = $1
       ORDER BY call_count ASC, cartela_id ASC`,
      [String(game.game_id)]
    );

    const groups = {};

    for (const row of historyResult.rows) {
      const key = String(row.call_count);

      if (!groups[key]) {
        groups[key] = {
          callCount: row.call_count,
          cartelas: [],
        };
      }

      // Reconstruct the called numbers at this historical call.
      const calledNumbers = calledBalls
        .slice(0, Number(row.call_count))
        .map(getNumber)
        .filter((n) => n !== null);

      const calledSet = new Set(calledNumbers);
      const matrix = Array.isArray(row.matrix) ? row.matrix : [];

      // Recalculate the exact patterns completed at this call.
      const result = getCompletedPatterns(matrix, calledSet);

      const patternNames = String(row.pattern)
        .toUpperCase()
        .split(",")
        .map((p) => p.trim());

      const selectedPatterns = result.patterns.filter((p) =>
        patternNames.includes(p.name)
      );

      const winningCells = [
        ...new Map(
          selectedPatterns
            .flatMap((pattern) => pattern.cells)
            .map(([r, c]) => [`${r}-${c}`, [r, c]])
        ).values(),
      ];

      const winningNumbers = [
        ...new Set(
          winningCells
            .map(([r, c]) => getNumber(matrix[r]?.[c]))
            .filter((n) => n !== null)
        ),
      ];

      groups[key].cartelas.push({
        id: row.cartela_id,
        pattern: row.pattern,
        matrix,
        calledNumbers,
        winningNumbers,
        winningCells,
        createdAt: row.created_at,
      });
    }

    return res.json({
      success: true,
      gameId: String(game.game_id),
      soldCartelasChecked: soldResult.rows.length,
      calledCount: calledBalls.length,
      newlySaved: newlySaved.length,
      groups: Object.values(groups),
    });
  } catch (error) {
    console.error("WINNER HISTORY SCAN ERROR:", error);

    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});


router.post("/:gameId/verify-cartela", async (req, res) => {
  try {
    const { gameId } = req.params;
    const { cartelaId } = req.body;

    console.log("=================================");
    console.log("VERIFY CARTELA");
    console.log("GAME ID:", gameId);
    console.log("CARTELA ID:", cartelaId);
    console.log("CARTELA ID TYPE:", typeof cartelaId);
    console.log("=================================");

    if (!gameId) {
      return res.status(400).json({
        sold: false,
        isWinner: false,
        error: "Game ID is required",
      });
    }

    if (
      cartelaId === undefined ||
      cartelaId === null ||
      String(cartelaId).trim() === ""
    ) {
      return res.status(400).json({
        sold: false,
        isWinner: false,
        error: "Cartela ID is required",
      });
    }

    // ============================================================
    // 1. FIND GAME
    // ============================================================

    const gameResult = await pool.query(
      `
      SELECT id, game_id, winning_pattern_count
      FROM games
      WHERE game_id = $1
      `,
      [gameId]
    );

    if (gameResult.rows.length === 0) {
      console.log("❌ GAME NOT FOUND:", gameId);

      return res.status(404).json({
        sold: false,
        isWinner: false,
        error: "Game not found",
        gameId,
      });
    }

    const gameDbId = gameResult.rows[0].id;
   const rawWinningPatternCount =
  gameResult.rows[0].winning_pattern_count;

const isFullHouseRequired =
  String(rawWinningPatternCount).toUpperCase() === "FULL_HOUSE";

const winningPatternCount = isFullHouseRequired
  ? null
  : Math.max(1, Number(rawWinningPatternCount) || 1);

    console.log(
      "🔒 WINNING PATTERN REQUIREMENT:",
      winningPatternCount
    );

    console.log("GAME STRING ID:", gameResult.rows[0].game_id);
    console.log("GAME DATABASE ID:", gameDbId);

    // ============================================================
    // 2. CHECK THAT CARTELA WAS SOLD IN THIS GAME
    // ============================================================

    const soldResult = await pool.query(
      `
      SELECT *
      FROM sold_cartelas
      WHERE game_id = $1
      AND cartela_id = $2
      `,
      [gameId, cartelaId]
    );

    console.log("SOLD ROWS:", soldResult.rows.length);

    if (soldResult.rows.length === 0) {
      console.log("❌ CARTELA WAS NOT SOLD IN THIS GAME");

      return res.json({
        sold: false,
        isWinner: false,
      });
    }

    console.log("✅ CARTELA IS SOLD");

    // ============================================================
    // 3. LOAD CARTELA
    // ============================================================

    const cartelaResult = await pool.query(
      `
      SELECT *
      FROM cartelas
      WHERE id = $1
      `,
      [cartelaId]
    );

    if (cartelaResult.rows.length === 0) {
      console.log("❌ CARTELA NOT FOUND:", cartelaId);

      return res.status(404).json({
        sold: true,
        isWinner: false,
        error: "Cartela not found",
      });
    }

    const cartela = cartelaResult.rows[0];

    console.log("CARTELA ID:", cartela.id);
    console.log("CARTELA SERIAL:", cartela.serial);

    // ============================================================
    // 4. READ PDF CARTELA FORMAT
    //
    // Database format:
    //
    // {
    //   B: [5 values],
    //   I: [5 values],
    //   N: [5 values],
    //   G: [5 values],
    //   O: [5 values]
    // }
    //
    // The center N[2] is ★ / FREE.
    // ============================================================

    const numbers =
      typeof cartela.numbers === "string"
        ? JSON.parse(cartela.numbers)
        : cartela.numbers;

    if (!numbers || typeof numbers !== "object") {
      return res.status(500).json({
        sold: true,
        isWinner: false,
        error: "Invalid cartela numbers format",
      });
    }

    const letters = ["B", "I", "N", "G", "O"];

    for (const letter of letters) {
      if (!Array.isArray(numbers[letter])) {
        return res.status(500).json({
          sold: true,
          isWinner: false,
          error: `Invalid cartela format: missing ${letter} column`,
        });
      }

      if (numbers[letter].length !== 5) {
        return res.status(500).json({
          sold: true,
          isWinner: false,
          error: `Invalid cartela format: ${letter} must contain 5 values`,
        });
      }
    }

    // ============================================================
    // 5. BUILD 5x5 BOARD FROM B/I/N/G/O COLUMNS
    // ============================================================

    const board = [];

    for (let row = 0; row < 5; row++) {
      const boardRow = [];

      for (let col = 0; col < 5; col++) {
        const letter = letters[col];
        const value = numbers[letter][row];

        // Center position is FREE
        if (row === 2 && col === 2) {
          boardRow.push("FREE");
        } else {
          boardRow.push(`${letter} ${value}`);
        }
      }

      board.push(boardRow);
    }

    console.log("=================================");
    console.log("CARTELA BOARD");
    console.log(JSON.stringify(board, null, 2));
    console.log("=================================");

    // ============================================================
    // 6. LOAD CALLED BALLS
    // ============================================================

    const calledResult = await pool.query(
      `
      SELECT ball
      FROM called_balls
      WHERE game_id = $1
      ORDER BY id ASC
      `,
      [gameDbId]
    );

    const calledBalls = calledResult.rows.map((row) => row.ball);

    const calledSet = new Set();

    for (const ball of calledBalls) {
      const number = parseInt(
        String(ball).trim().split(/\s+/).pop(),
        10
      );

      if (!Number.isNaN(number)) {
        calledSet.add(number);
      }
    }

    console.log("CALLED BALLS:", calledBalls);
    console.log(
      "CALLED NUMBERS:",
      Array.from(calledSet)
    );
const winningPatterns = [];
    function marked(cell) {
      if (cell === "FREE") {
        return true;
      }

      const cellNumber = parseInt(
        String(cell).trim().split(/\s+/).pop(),
        10
      );

      if (Number.isNaN(cellNumber)) {
        return false;
      }

      const result = calledSet.has(cellNumber);

      if (process.env.DEBUG_BINGO === "true") {
        console.log(
          `MARK CHECK | ${cell} | number=${cellNumber} | marked=${result}`
        );
      }

      return result;
    }

   // ============================================================
// 8. HORIZONTAL LINES
// ============================================================

let horizontalCount = 0;

for (let row = 0; row < 5; row++) {
  let complete = true;

  for (let col = 0; col < 5; col++) {
    if (!marked(board[row][col])) {
      complete = false;
      break;
    }
  }

  if (complete) {
    horizontalCount++;

    const patternCells = [];

    for (let col = 0; col < 5; col++) {
      patternCells.push(`${row}-${col}`);
    }

    winningPatterns.push(patternCells);
  }
}

const horizontalWinner = horizontalCount > 0;


// ============================================================
// 9. VERTICAL LINES
// ============================================================

let verticalCount = 0;

for (let col = 0; col < 5; col++) {
  let complete = true;

  for (let row = 0; row < 5; row++) {
    if (!marked(board[row][col])) {
      complete = false;
      break;
    }
  }

  if (complete) {
    verticalCount++;

    const patternCells = [];

    for (let row = 0; row < 5; row++) {
      patternCells.push(`${row}-${col}`);
    }

    winningPatterns.push(patternCells);
  }
}

const verticalWinner = verticalCount > 0;


// ============================================================
// 10. DIAGONALS
// ============================================================

let diag1Winner = true;

for (let i = 0; i < 5; i++) {
  if (!marked(board[i][i])) {
    diag1Winner = false;
    break;
  }
}

let diag2Winner = true;

for (let i = 0; i < 5; i++) {
  if (!marked(board[i][4 - i])) {
    diag2Winner = false;
    break;
  }
}

let diagonalCount = 0;

if (diag1Winner) {
  diagonalCount++;

  const patternCells = [];

  for (let i = 0; i < 5; i++) {
    patternCells.push(`${i}-${i}`);
  }

  winningPatterns.push(patternCells);
}

if (diag2Winner) {
  diagonalCount++;

  const patternCells = [];

  for (let i = 0; i < 5; i++) {
    patternCells.push(`${i}-${4 - i}`);
  }

  winningPatterns.push(patternCells);
}

const diagonalWinner = diagonalCount > 0;


// ============================================================
// 11. FOUR CORNERS
// ============================================================

const fourCornersWinner =
  marked(board[0][0]) &&
  marked(board[0][4]) &&
  marked(board[4][0]) &&
  marked(board[4][4]);

if (fourCornersWinner) {
  winningPatterns.push([
    "0-0",
    "0-4",
    "4-0",
    "4-4",
  ]);
}


// ============================================================
// 11B. FOUR CORNERS NEAR STAR
// ============================================================

const fourCornersNearStarWinner =
  marked(board[1][1]) &&
  marked(board[1][3]) &&
  marked(board[3][1]) &&
  marked(board[3][3]);

if (fourCornersNearStarWinner) {
  winningPatterns.push([
    "1-1",
    "1-3",
    "3-1",
    "3-3",
  ]);
}


// ============================================================
// 12. FULL HOUSE
// ============================================================

let fullHouseWinner = true;

for (let row = 0; row < 5; row++) {
  for (let col = 0; col < 5; col++) {
    if (!marked(board[row][col])) {
      fullHouseWinner = false;
      break;
    }
  }

  if (!fullHouseWinner) {
    break;
  }
}

if (fullHouseWinner) {
  const patternCells = [];

  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      patternCells.push(`${row}-${col}`);
    }
  }

  winningPatterns.push(patternCells);
}


// ============================================================
// 13. COUNT ALL COMPLETED WINNING PATTERNS
// ============================================================

const completedWinningPatterns =
  winningPatterns.length;


// ============================================================
// 13B. FINAL WINNER
// ============================================================

const isWinner = isFullHouseRequired
  ? fullHouseWinner
  : completedWinningPatterns >= winningPatternCount;


// ============================================================
// ONLY THE REQUIRED NUMBER OF PATTERNS BECOME RED
// ============================================================

const winningCells = winningPatterns
  .slice(0, winningPatternCount)
  .flat();
    // ============================================================
    // 14. LOG RESULT
    // ============================================================

    console.log("=================================");
    console.log("BINGO VERIFICATION RESULT");
    console.log("Cartela:", cartelaId);

    console.log("---------------------------------");

    console.log(
      "Horizontal count:",
      horizontalCount
    );

    console.log(
      "Vertical count:",
      verticalCount
    );

    console.log(
      "Diagonal count:",
      diagonalCount
    );

    console.log(
      "Diagonal 1:",
      diag1Winner
    );

    console.log(
      "Diagonal 2:",
      diag2Winner
    );

    console.log(
      "Four Corners:",
      fourCornersWinner
    );

    console.log(
      "Four Corners Near Star:",
      fourCornersNearStarWinner
    );

    console.log(
      "Full House:",
      fullHouseWinner
    );

    console.log("---------------------------------");

    console.log(
      "COMPLETED PATTERNS:",
      completedWinningPatterns
    );

    console.log(
      "REQUIRED PATTERNS:",
      winningPatternCount
    );

    console.log(
      "FINAL WINNER:",
      isWinner
    );

    console.log("=================================");

    // ============================================================
    // 15. RESPONSE
    // ============================================================

    return res.json({
      sold: true,

      isWinner,
  winningCells,
      isLine:
        horizontalWinner ||
        verticalWinner ||
        diagonalWinner,

      isHorizontal: horizontalWinner,

      isVertical: verticalWinner,

      isDiagonal: diagonalWinner,

      isFourCorners: fourCornersWinner,

      isFourCornersNearStar:
        fourCornersNearStarWinner,

      isFullHouse:
        fullHouseWinner,

      // Counts for debugging/frontend
      horizontalCount,

      verticalCount,

      diagonalCount,

      completedWinningPatterns,

      requiredWinningPatterns:
        winningPatternCount,

      cartela: {
        ...cartela,
        matrix: board,
      },
    });
  } catch (error) {
    console.error("❌ ERROR VERIFYING CARTELA:", error);
    return res.status(500).json({
      sold: false,
      isWinner: false,
      error: "Internal server error",
    });
  }
});

router.post("/:id/reset", async (req, res) => {
  try {
    const { id } = req.params;

    console.log("Reset requested for game:", id);

    const result = await pool.query(
      `
      DELETE FROM called_balls
      WHERE game_id = $1
      `,
      [id]
    );

    console.log("Deleted rows:", result.rowCount);

    res.json({
      success: true
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err.message
    });
  }
});


router.post("/:id/reset", async (req, res) => {
  try {
    const { id } = req.params;

    console.log("Reset requested for game:", id);

    const result = await pool.query(
      `
      DELETE FROM called_balls
      WHERE game_id = $1
      `,
      [id]
    );

    console.log("Deleted rows:", result.rowCount);

    res.json({
      success: true
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err.message
    });
  }
});

// ============================================================
// GET ALL SOLD CARTELAS + AUTHENTIC DATABASE LAYOUT FOR A GAME
// ============================================================
router.get("/:gameId/sold-cartelas", async (req, res) => {
  try {
    const { gameId } = req.params;

    console.log("🔍 SOLD CARTELAS REQUEST FOR GAME:", gameId);

    const result = await pool.query(
      `
      SELECT
        c.id,
        c.serial,
        c.numbers
      FROM sold_cartelas sc
      INNER JOIN cartelas c
        ON c.id::text = sc.cartela_id::text
      WHERE sc.game_id::text = $1
      ORDER BY c.id ASC
      `,
      [String(gameId)]
    );

    const soldCartelas = result.rows.map((cartela) => {
      const numbers =
        typeof cartela.numbers === "string"
          ? JSON.parse(cartela.numbers)
          : cartela.numbers;

      return {
        id: String(cartela.id),
        cartela_id: String(cartela.id),
        serial: cartela.serial,
        numbers,

        // Optional: provide the same 5x5 structure
        // your frontend currently expects.
        matrix: [
          [
            numbers.B?.[0],
            numbers.I?.[0],
            numbers.N?.[0],
            numbers.G?.[0],
            numbers.O?.[0],
          ],
          [
            numbers.B?.[1],
            numbers.I?.[1],
            numbers.N?.[1],
            numbers.G?.[1],
            numbers.O?.[1],
          ],
          [
            numbers.B?.[2],
            numbers.I?.[2],
            "FREE",
            numbers.G?.[2],
            numbers.O?.[2],
          ],
          [
            numbers.B?.[3],
            numbers.I?.[3],
            numbers.N?.[3],
            numbers.G?.[3],
            numbers.O?.[3],
          ],
          [
            numbers.B?.[4],
            numbers.I?.[4],
            numbers.N?.[4],
            numbers.G?.[4],
            numbers.O?.[4],
          ],
        ],
      };
    });

    console.log(
      `✅ AUTHENTIC SOLD CARTELAS LOADED: ${soldCartelas.length}`
    );

    res.json({
      success: true,
      gameId,
      count: soldCartelas.length,
      soldCartelas,
    });

  } catch (error) {
    console.error(
      "❌ ERROR LOADING SOLD CARTELAS:",
      error
    );

    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ==========================================================================
// MANUAL DELETE ROUTE FOR HOUSE PERIOD RECORDS (Daily, Weekly, Monthly, Yearly)
// ==========================================================================
router.delete("/house/:id/period", async (req, res) => {
  try {
    const { id } = req.params;
    const { period } = req.body;

    let deleteQuery;
    let queryParams = [id];

    if (period === "daily") {
      deleteQuery = `
        DELETE FROM games 
        WHERE house_id = $1::text 
        AND game_date::timestamp < NOW() - INTERVAL '24 hours'
      `;
    } else if (period === "weekly") {
      deleteQuery = `
        DELETE FROM games 
        WHERE house_id = $1::text 
        AND game_date::timestamp < NOW() - INTERVAL '7 days'
      `;
    } else if (period === "monthly") {
      deleteQuery = `
        DELETE FROM games 
        WHERE house_id = $1::text 
        AND game_date::timestamp < NOW() - INTERVAL '30 days'
      `;
    } else if (period === "yearly") {
      deleteQuery = `
        DELETE FROM games 
        WHERE house_id = $1::text 
        AND game_date::timestamp < NOW() - INTERVAL '365 days'
      `;
    } else {
      return res.status(400).json({ success: false, error: "Invalid period specified" });
    }

    const result = await pool.query(deleteQuery, queryParams);

    res.json({
      success: true,
      deletedCount: result.rowCount,
      message: `Successfully deleted ${period} records manually.`,
    });
  } catch (err) {
    console.error("Error deleting house records by period:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================================================
// GET DAILY PERFORMANCE REPORT FOR THE PAST YEAR
// ==========================================================================
router.get("/house/:id/yearly-daily-report", async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        TO_CHAR(game_date::timestamp, 'YYYY-MM-DD') as report_date,
        COUNT(*) as games_played,
        SUM(cards_sold) as total_cartelas_sold,
        SUM(commission) as total_commission
      FROM games
      WHERE house_id = $1::text
      AND game_date::timestamp >= NOW() - INTERVAL '365 days'
      GROUP BY TO_CHAR(game_date::timestamp, 'YYYY-MM-DD')
      ORDER BY report_date DESC;
    `;

    const result = await pool.query(query, [id]);

    res.json({
      success: true,
      dailyReport: result.rows,
    });
  } catch (err) {
    console.error("Error fetching yearly daily report:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get("/house/:id/performance", async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT

        -- DAILY: past 24 hours
        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '24 hours'
            THEN cards_sold
            ELSE 0
          END
        ), 0) AS daily_cards,

        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '24 hours'
            THEN house_commission
            ELSE 0
          END
        ), 0) AS daily_commission,

        COUNT(
          CASE
            WHEN created_at >= NOW() - INTERVAL '24 hours'
            THEN 1
          END
        ) AS daily_games,


        -- WEEKLY: past 7 days
        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '7 days'
            THEN cards_sold
            ELSE 0
          END
        ), 0) AS weekly_cards,

        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '7 days'
            THEN house_commission
            ELSE 0
          END
        ), 0) AS weekly_commission,

        COUNT(
          CASE
            WHEN created_at >= NOW() - INTERVAL '7 days'
            THEN 1
          END
        ) AS weekly_games,


        -- MONTHLY: past 30 days
        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '30 days'
            THEN cards_sold
            ELSE 0
          END
        ), 0) AS monthly_cards,

        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '30 days'
            THEN house_commission
            ELSE 0
          END
        ), 0) AS monthly_commission,

        COUNT(
          CASE
            WHEN created_at >= NOW() - INTERVAL '30 days'
            THEN 1
          END
        ) AS monthly_games,


        -- YEARLY: past 365 days
        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '365 days'
            THEN cards_sold
            ELSE 0
          END
        ), 0) AS yearly_cards,

        COALESCE(SUM(
          CASE
            WHEN created_at >= NOW() - INTERVAL '365 days'
            THEN house_commission
            ELSE 0
          END
        ), 0) AS yearly_commission,

        COUNT(
          CASE
            WHEN created_at >= NOW() - INTERVAL '365 days'
            THEN 1
          END
        ) AS yearly_games

      FROM games
      WHERE house_id = $1::text;
    `;

    const result = await pool.query(query, [id]);

    console.log("📊 HOUSE PERFORMANCE:", id);
    console.log("📅 PERFORMANCE RESULT:", result.rows[0]);

    res.json({
      success: true,
      performance: result.rows[0],
    });

  } catch (err) {
    console.error("❌ Error fetching house performance:", err);

    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});
router.get("/test-db", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) AS total_games,
        COALESCE(SUM(cards_sold), 0) AS total_cards,
        COALESCE(SUM(house_commission), 0) AS total_commission
      FROM games
    `);

    res.json({
      success: true,
      database: result.rows[0],
    });
  } catch (err) {
    console.error("TEST DB ERROR:", err);

    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

module.exports = router;
module.exports.setSocketIO = setSocketIO;