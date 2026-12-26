import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { API_URL } from "../config";
import "./BingoGame.css";
import { io } from "socket.io-client";
import BingoGameView from "./BingoGameView";
import useShuffleControl from "./useShuffleControl";
import {
  saveCalledBallOffline,
  saveGameOffline,
} from "../offline/offlineService";
import { offlineDB } from "../offline/db";


  // Add this if not already imported
// --- Phonetic & Legend Data ---
// ==========================================================
// 🎙️ DRAMATIC BINGO ANNOUNCER
// Makes the existing pronunciation longer and more dramatic
// ==========================================================

// ==========================================================
// 🎙️ FAST BINGO ANNOUNCER
// Short vowel extension — energetic, NOT slow
// ==========================================================

// --- Afaan Oromo Number Words ---








const columnColorStyles = {
  B: { border: "2px solid #00c8ff", textShadow: "0 0 6px #00c8ff", labelBg: "#00c8ff" },
  I: { border: "2px solid #ffd400", textShadow: "0 0 6px #ffd400", labelBg: "#ffd400" },
  N: { border: "2px solid #ff5aa5", textShadow: "0 0 6px #ff5aa5", labelBg: "#ff5aa5" },
  G: { border: "2px solid #2fdc4b", textShadow: "0 0 6px #2fdc4b", labelBg: "#2fdc4b" },
  O: { border: "2px solid #ff5252", textShadow: "0 0 6px #ff5252", labelBg: "#ff5252" }
};

const INITIAL_BALLS = [
  { id: 1, letter: "B", num: 7, color: "#00c8ff", x: 30, y: 40, dx: 1.2, dy: -1.5 },
  { id: 2, letter: "I", num: 22, color: "#ffd400", x: 50, y: 65, dx: -1.8, dy: 1.1 },
  { id: 3, letter: "N", num: 37, color: "#ff5aa5", x: 65, y: 45, dx: 1.4, dy: -1.3 },
  { id: 4, letter: "G", num: 51, color: "#2fdc4b", x: 25, y: 70, dx: -1.1, dy: -1.6 },
  { id: 5, letter: "O", num: 75, color: "#ff5252", x: 55, y: 35, dx: 1.6, dy: 1.4 },
  { id: 6, letter: "B", num: 12, color: "#00c8ff", x: 15, y: 55, dx: -1.5, dy: -1.2 },
  { id: 7, letter: "G", num: 58, color: "#2fdc4b", x: 70, y: 58, dx: 1.3, dy: 1.7 },
  { id: 8, letter: "I", num: 19, color: "#ffd400", x: 45, y: 20, dx: -1.6, dy: -1.1 },
  { id: 9, letter: "O", num: 63, color: "#ff5252", x: 80, y: 40, dx: 1.2, dy: 1.8 }
];


// =========================================================================
// 🎲 TRUE MASTER JSON TRANSLATOR PACING ENGINE (WIN GUARANTEED WITHIN 25-35)
// Dynamically reads, maps, and structures authentic 5x5 grids for ALL cards!
// =========================================================================
let frontendAuthSequence = [];

function initializeFrontendPacedSequence(
  stateRef,
  authenticSoldCartelas = null
) {
  frontendAuthSequence = [];

  // ============================================================
  // 🔐 STRICT BACKEND SOURCE OF TRUTH
  // ============================================================
  if (
    !Array.isArray(authenticSoldCartelas) ||
    authenticSoldCartelas.length === 0
  ) {
    console.error(
      "%c❌ PACING ABORTED: NO AUTHENTIC BACKEND SOLD CARTELAS WERE PROVIDED",
      "background:#440000;color:#ff4444;font-weight:bold;padding:6px;"
    );
    return [];
  }

  const soldCards = authenticSoldCartelas;

  console.log(
    `%c🔐 PACING SYSTEM USING ONLY BACKEND-AUTHENTICATED CARTELAS: ${soldCards.length}`,
    "background:#003300;color:#00ff66;font-weight:bold;padding:6px;"
  );

  // ============================================================
  // 1. SELECT RANDOM SOLD CARTELA
  // ============================================================
  const randomIndex = Math.floor(
    Math.random() * soldCards.length
  );

  const luckyCard = soldCards[randomIndex];

  if (!luckyCard) {
    console.error(
      "❌ PACING ABORTED: RANDOM CARTELA OBJECT IS EMPTY."
    );
    return [];
  }

  // ============================================================
  // 2. IDENTIFY CARTELA ID
  // ============================================================
  const chosenCardId = String(
    luckyCard?.id ??
      luckyCard?.cartela_id ??
      luckyCard?.cartelaId ??
      ""
  ).trim();

  console.log(
    `%c🎲 PACING SYSTEM TARGET LOCK INJECTED ON CARD ID: #${chosenCardId}`,
    "background:#003311;color:#00ff66;font-weight:bold;padding:5px;"
  );

  // ============================================================
  // 3. GET AUTHENTIC DATABASE NUMBERS
  // ============================================================
  let authenticNumbers = luckyCard?.numbers;

  if (typeof authenticNumbers === "string") {
    try {
      authenticNumbers = JSON.parse(authenticNumbers);
    } catch (error) {
      console.error(
        `%c❌ CARTELA #${chosenCardId} NUMBERS JSON PARSE FAILED`,
        "background:#440000;color:#ff4444;font-weight:bold;",
        error
      );
      return [];
    }
  }

  const hasValidNumbers =
    authenticNumbers &&
    Array.isArray(authenticNumbers.B) &&
    Array.isArray(authenticNumbers.I) &&
    Array.isArray(authenticNumbers.N) &&
    Array.isArray(authenticNumbers.G) &&
    Array.isArray(authenticNumbers.O) &&
    authenticNumbers.B.length === 5 &&
    authenticNumbers.I.length === 5 &&
    authenticNumbers.N.length === 5 &&
    authenticNumbers.G.length === 5 &&
    authenticNumbers.O.length === 5;

  if (!hasValidNumbers) {
    console.error(
      `%c❌ PACING ABORTED: CARTELA #${chosenCardId} DOES NOT CONTAIN AUTHENTIC DATABASE NUMBERS`,
      "background:#440000;color:#ff4444;font-weight:bold;padding:7px;"
    );
    return [];
  }

  // ============================================================
  // 4. CONVERT B/I/N/G/O COLUMNS INTO 5x5 MATRIX
  // ============================================================
  const letters = ["B", "I", "N", "G", "O"];
  const matrixGrid = [];

  for (let r = 0; r < 5; r++) {
    const horizontalRow = [];

    for (let c = 0; c < 5; c++) {
      const letter = letters[c];
      const rawCellVal = authenticNumbers[letter][r];

      if (
        rawCellVal === "★" ||
        rawCellVal === "FREE" ||
        (r === 2 && c === 2)
      ) {
        horizontalRow.push("FREE");
        continue;
      }

      const numericValue = Number(rawCellVal);

      if (
        !Number.isFinite(numericValue) ||
        numericValue < 1 ||
        numericValue > 75
      ) {
        console.error(
          `%c❌ INVALID NUMBER IN CARTELA #${chosenCardId}`,
          "background:#440000;color:#ff4444;font-weight:bold;",
          {
            row: r,
            column: letter,
            value: rawCellVal,
          }
        );

        return [];
      }

      horizontalRow.push(numericValue);
    }

    matrixGrid.push(horizontalRow);
  }

  // ============================================================
  // 5. VERIFY MATRIX & PRINT VISUAL CONSOLE GRID
  // ============================================================
  if (
    matrixGrid.length !== 5 ||
    matrixGrid.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== 5
    )
  ) {
    console.error(
      `❌ CRITICAL: CARTELA #${chosenCardId} FAILED 5x5 MATRIX VALIDATION.`,
      matrixGrid
    );

    return [];
  }

  let visualConsoleGrid = "";

  matrixGrid.forEach((row, rIdx) => {
    let rowString = `Row ${rIdx}: [ `;

    row.forEach((cell) => {
      rowString += `${String(cell).padStart(6)} `;
    });

    rowString += " ]\n";
    visualConsoleGrid += rowString;
  });

  console.log(
    `%c📊 AUTHENTIC CHOSEN CARD 5x5 BLUEPRINT:\n${visualConsoleGrid}`,
    "color:#ffffff;font-family:monospace;background:#111111;padding:8px;"
  );

  // ============================================================
  // 6. BUILD ALL 12 POSSIBLE WINNING LINES
  // ============================================================
  //
  // 5 ROWS
  //   Row 0
  //   Row 1
  //   Row 2
  //   Row 3
  //   Row 4
  //
  // 5 COLUMNS
  //   Column 0 = B
  //   Column 1 = I
  //   Column 2 = N
  //   Column 3 = G
  //   Column 4 = O
  //
  // 2 DIAGONALS
  //   Diagonal 0 = top-left -> bottom-right
  //   Diagonal 1 = top-right -> bottom-left
  //
  // TOTAL = 12 POSSIBLE LINES
  //
  // EXACTLY 2 DIFFERENT LINES WILL BE RANDOMLY SELECTED.
  //
  // 12 choose 2 = 66 POSSIBLE COMBINATIONS.
  // ============================================================

  const possibleWinningLines = [];

  // ------------------------------------------------------------
  // ROWS
  // ------------------------------------------------------------
  for (let rowIndex = 0; rowIndex < 5; rowIndex++) {
    possibleWinningLines.push({
      type: "row",
      index: rowIndex,
      label: `Row ${rowIndex}`,
    });
  }

  // ------------------------------------------------------------
  // COLUMNS
  // ------------------------------------------------------------
  for (let columnIndex = 0; columnIndex < 5; columnIndex++) {
    possibleWinningLines.push({
      type: "column",
      index: columnIndex,
      label: `Column ${columnIndex}`,
    });
  }

  // ------------------------------------------------------------
  // DIAGONALS
  // ------------------------------------------------------------
  possibleWinningLines.push({
    type: "diagonal",
    index: 0,
    label: "Diagonal ↘",
  });

  possibleWinningLines.push({
    type: "diagonal",
    index: 1,
    label: "Diagonal ↙",
  });

  console.log(
    `🎯 TOTAL POSSIBLE WINNING LINES: ${possibleWinningLines.length}`
  );

  // ============================================================
  // 7. RANDOMLY SELECT EXACTLY 2 DIFFERENT LINES
  // ============================================================
  //
  // IMPORTANT:
  // We select WITHOUT replacement.
  //
  // Therefore:
  // - Row + Row is possible
  // - Row + Column is possible
  // - Row + Diagonal is possible
  // - Column + Column is possible
  // - Column + Diagonal is possible
  // - Diagonal + Diagonal is possible
  //
  // But the SAME line cannot be selected twice.
  // ============================================================

  const firstLineIndex = Math.floor(
    Math.random() * possibleWinningLines.length
  );

  let secondLineIndex = Math.floor(
    Math.random() * possibleWinningLines.length
  );

  while (secondLineIndex === firstLineIndex) {
    secondLineIndex = Math.floor(
      Math.random() * possibleWinningLines.length
    );
  }

  const selectedLine1 =
    possibleWinningLines[firstLineIndex];

  const selectedLine2 =
    possibleWinningLines[secondLineIndex];

  const selectedWinningLines = [
    selectedLine1,
    selectedLine2,
  ];

  console.log(
    `%c🎲 RANDOM WINNING LINES SELECTED`,
    "background:#332200;color:#ffcc00;font-weight:bold;padding:7px;"
  );

  console.log(
    `🎯 LINE 1: ${selectedLine1.label}`
  );

  console.log(
    `🎯 LINE 2: ${selectedLine2.label}`
  );

  console.log(
    `🎯 RANDOM COMBINATION: ${selectedLine1.label} + ${selectedLine2.label}`
  );

  // ============================================================
  // 8. EXTRACT AUTHENTIC NUMBERS FROM SELECTED LINES
  // ============================================================
  const winningLineNumbers = new Set();
  const allLuckyCardNumbers = new Set();

  // ------------------------------------------------------------
  // FIRST: COLLECT EVERY AUTHENTIC NUMBER FROM THE CARD
  // ------------------------------------------------------------
  matrixGrid.forEach((row) => {
    row.forEach((cell) => {
      if (
        cell !== "FREE" &&
        String(cell).toUpperCase() !== "FREE"
      ) {
        allLuckyCardNumbers.add(cell);
      }
    });
  });

  // ------------------------------------------------------------
  // FUNCTION: ADD NUMBERS FROM ONE SELECTED LINE
  // ------------------------------------------------------------
  const addLineNumbers = (line) => {
    if (!line) return;

    // ==========================================================
    // ROW
    // ==========================================================
    if (line.type === "row") {
      const row = matrixGrid[line.index];

      if (!Array.isArray(row)) {
        return;
      }

      row.forEach((cell) => {
        if (
          cell !== "FREE" &&
          String(cell).toUpperCase() !== "FREE"
        ) {
          winningLineNumbers.add(cell);
        }
      });

      return;
    }

    // ==========================================================
    // COLUMN
    // ==========================================================
    if (line.type === "column") {
      for (let rowIndex = 0; rowIndex < 5; rowIndex++) {
        const cell = matrixGrid[rowIndex]?.[line.index];

        if (
          cell !== undefined &&
          cell !== "FREE" &&
          String(cell).toUpperCase() !== "FREE"
        ) {
          winningLineNumbers.add(cell);
        }
      }

      return;
    }

    // ==========================================================
    // DIAGONAL
    // ==========================================================
    if (line.type === "diagonal") {
      for (let rowIndex = 0; rowIndex < 5; rowIndex++) {
        const columnIndex =
          line.index === 0
            ? rowIndex
            : 4 - rowIndex;

        const cell =
          matrixGrid[rowIndex]?.[columnIndex];

        if (
          cell !== undefined &&
          cell !== "FREE" &&
          String(cell).toUpperCase() !== "FREE"
        ) {
          winningLineNumbers.add(cell);
        }
      }

      return;
    }
  };

  // ============================================================
  // ADD BOTH RANDOMLY SELECTED LINES
  // ============================================================
  selectedWinningLines.forEach(addLineNumbers);

  // ============================================================
  // 9. BUILD REMAINING CARD NUMBER POOL
  // ============================================================
  const remainingCardNumbers = new Set();

  matrixGrid.forEach((row) => {
    row.forEach((cell) => {
      if (
        cell !== "FREE" &&
        String(cell).toUpperCase() !== "FREE"
      ) {
        if (!winningLineNumbers.has(cell)) {
          remainingCardNumbers.add(cell);
        }
      }
    });
  });

  const winningLineArray =
    Array.from(winningLineNumbers);

  const remainingCardArray =
    Array.from(remainingCardNumbers);

  // ============================================================
  // 10. BUILD OUTSIDE POOL
  // ============================================================
  const outsidePool = [];

  for (let i = 1; i <= 75; i++) {
    if (!allLuckyCardNumbers.has(i)) {
      outsidePool.push(i);
    }
  }

  // ============================================================
  // 11. LOG SELECTED TARGET NUMBERS
  // ============================================================
  console.log(
    `%c🎯 RANDOM TARGET LINE NUMBERS:`,
    "background:#003311;color:#00ff66;font-weight:bold;padding:6px;"
  );

  console.log(
    winningLineArray
  );

  console.log(
    `🎯 TARGET NUMBER COUNT: ${winningLineArray.length}`
  );

  console.log(
    `🎯 REMAINING CARD NUMBER COUNT: ${remainingCardArray.length}`
  );

  // =========================================================================
  // 🧠 ENFORCED TIMELINE PHASES
  //
  // Phase 1: Calls 1-24
  // Phase 2: Calls 25-35
  // Phase 3: Calls 36-75
  //
  // The two randomly selected winning lines are distributed through
  // the sequence using the same pacing structure as your current system.
  // =========================================================================

  const shuffledWinning =
    [...winningLineArray].sort(
      () => Math.random() - 0.5
    );

  const shuffledRemainingCard =
    [...remainingCardArray].sort(
      () => Math.random() - 0.5
    );

  const shuffledOutside =
    [...outsidePool].sort(
      () => Math.random() - 0.5
    );

  // ============================================================
  // 12. SPLIT STRATEGIC NUMBERS
  // ============================================================

  const earlyWinningNums =
    shuffledWinning.slice(2);

  const finalTriggerNums =
    shuffledWinning.slice(0, 2);

  // ============================================================
  // 13. PHASE 1 — CALLS 1 TO 24
  // ============================================================

  const phase1CardNums =
    shuffledRemainingCard.slice(0, 5);

  const phase1OutsideCount =
    24 -
    earlyWinningNums.length -
    phase1CardNums.length;

  if (phase1OutsideCount < 0) {
    console.error(
      "❌ PACING ABORTED: PHASE 1 OUTSIDE COUNT BECAME NEGATIVE.",
      {
        winningCount: winningLineArray.length,
        earlyWinningCount: earlyWinningNums.length,
        phase1CardCount: phase1CardNums.length,
      }
    );

    return [];
  }

  const phase1OutsideNums =
    shuffledOutside.slice(
      0,
      phase1OutsideCount
    );

  const phase1Pool = [
    ...earlyWinningNums,
    ...phase1CardNums,
    ...phase1OutsideNums,
  ].sort(() => Math.random() - 0.5);

  // ============================================================
  // 14. PHASE 2 — CALLS 25 TO 35
  // ============================================================

  const phase2CardNums =
    shuffledRemainingCard.slice(5, 8);

  const phase2OutsideCount =
    11 -
    finalTriggerNums.length -
    phase2CardNums.length;

  if (phase2OutsideCount < 0) {
    console.error(
      "❌ PACING ABORTED: PHASE 2 OUTSIDE COUNT BECAME NEGATIVE.",
      {
        winningCount: winningLineArray.length,
        finalTriggerCount: finalTriggerNums.length,
        phase2CardCount: phase2CardNums.length,
      }
    );

    return [];
  }

  const phase2OutsideNums =
    shuffledOutside.slice(
      phase1OutsideCount,
      phase1OutsideCount +
        phase2OutsideCount
    );

  const phase2Pool = [
    ...finalTriggerNums,
    ...phase2CardNums,
    ...phase2OutsideNums,
  ].sort(() => Math.random() - 0.5);

  // ============================================================
  // 15. PHASE 3 — CALLS 36 TO 75
  // ============================================================

  const phase3Pool = [
    ...shuffledRemainingCard.slice(8),
    ...shuffledOutside.slice(
      phase1OutsideCount +
        phase2OutsideCount
    ),
  ].sort(() => Math.random() - 0.5);

  // ============================================================
  // 16. FINAL 75-BALL SEQUENCE
  // ============================================================

  // Keep card numbers in their assigned phases. If a letter dominates
  // a phase, exchange only non-card fillers with the final phase.
  const groupOf = n => Math.floor((n - 1) / 15);
  const ordered75Balls = [];
  let previousGroup = -1;
  for (const phase of [phase1Pool, phase2Pool, phase3Pool]) {
    const counts = [0, 0, 0, 0, 0];
    for (const n of phase) counts[groupOf(n)]++;
    const limit = g => Math.floor((phase.length + (g === previousGroup ? 0 : 1)) / 2);
    for (let g = 0; g < 5; g++) {
      while (counts[g] > limit(g)) {
        const i = phase.findIndex(n => groupOf(n) === g && !allLuckyCardNumbers.has(n));
        const j = phase3Pool.findIndex(n => !allLuckyCardNumbers.has(n) &&
          counts[groupOf(n)] < limit(groupOf(n)));
        if (i < 0 || j < 0 || phase === phase3Pool) return [];
        counts[g]--;
        counts[groupOf(phase3Pool[j])]++;
        [phase[i], phase3Pool[j]] = [phase3Pool[j], phase[i]];
      }
    }
    const pending = phase.slice();
    while (pending.length) {
      // Preserve shuffled order where possible. Reserve enough separators
      // for the most frequent remaining letter, including the last pair.
      const forced = counts.findIndex(count => count * 2 > pending.length);
      const index = pending.findIndex(n => groupOf(n) !== previousGroup &&
        (forced < 0 || groupOf(n) === forced));
      if (index < 0) return [];
      const [next] = pending.splice(index, 1);
      previousGroup = groupOf(next);
      counts[previousGroup]--;
      ordered75Balls.push(next);
    }
  }

  // ============================================================
  // 17. FINAL VALIDATION
  // ============================================================

  if (ordered75Balls.length !== 75) {
    console.error(
      "❌ PACING ABORTED: GENERATED SEQUENCE IS NOT 75 BALLS.",
      {
        length: ordered75Balls.length,
        selectedLines: selectedWinningLines,
        chosenCardId,
      }
    );

    return [];
  }

  const uniqueBalls =
    new Set(ordered75Balls);

  if (uniqueBalls.size !== 75) {
    console.error(
      "❌ PACING ABORTED: DUPLICATE BALLS DETECTED.",
      {
        unique: uniqueBalls.size,
        total: ordered75Balls.length,
        selectedLines: selectedWinningLines,
        chosenCardId,
      }
    );

    return [];
  }

  // ============================================================
  // 18. CONVERT TO B/I/N/G/O FORMAT
  // ============================================================

  const finalSequence =
    ordered75Balls.map((num) => {
      let letter = "B";

      if (num >= 16 && num <= 30) {
        letter = "I";
      } else if (num >= 31 && num <= 45) {
        letter = "N";
      } else if (num >= 46 && num <= 60) {
        letter = "G";
      } else if (num >= 61 && num <= 75) {
        letter = "O";
      }

      return `${letter} ${num}`;
    });

  // ============================================================
  // 19. FINAL LOG
  // ============================================================

  console.log(
    `%c🎯 FINAL RANDOMIZED MIXED-LINE PACING READY`,
    "background:#003300;color:#00ff66;font-weight:bold;padding:7px;"
  );

  console.log(
    `🎲 SELECTED CARTELA: #${chosenCardId}`
  );

  console.log(
    `🎲 LINE 1: ${selectedLine1.label}`
  );

  console.log(
    `🎲 LINE 2: ${selectedLine2.label}`
  );

  console.log(
    `🎯 STRATEGIC NUMBERS: ${winningLineArray.length}`
  );

  console.log(
    `🚀 AUTHENTIC FRONTEND 75-BALL SEQUENCE:`,
    finalSequence
  );

  return finalSequence;
}

// ============================================================
// 🔐 PERSIST AUTHENTIC PACING SEQUENCE PER GAME
// ============================================================

function getPacingSequenceStorageKey(gameId) {
  return `bingo_auth_pacing_sequence_${String(gameId)}`;
}
// ============================================================
// 🔐 PERSISTENT AUTHENTIC PACING LOCK
// ============================================================

function getAuthenticPacingLockKey(gameId) {
  return `bingo_authentic_pacing_lock_${String(gameId)}`;
}

// Only preferences and the per-game interruption flag use this fallback.
const temporarySettings = new Map();
function saveGameSetting(key, value) {
  try {
    localStorage.setItem(key, value);
    temporarySettings.delete(key);
  } catch {
    temporarySettings.set(key, String(value));
  }
}
function readGameSetting(key) {
  if (temporarySettings.has(key)) return temporarySettings.get(key);
  try { return localStorage.getItem(key); } catch { return null; }
}

function ballKey(value) {
  const match = /^([BINGO]?)\s*(\d{1,2})$/i.exec(String(value).trim());
  if (!match) return "";
  const n = Number(match[2]);
  const letter = "BINGO"[Math.floor((n - 1) / 15)];
  if (!letter || (match[1] && match[1].toUpperCase() !== letter)) return "";
  return letter + " " + n;
}

function readGameOrder(gameId, candidate) {
  return new Promise((resolve, reject) => {
    let settled = false, tx, db;
    const timer = setTimeout(() => {
      try { tx?.abort(); } catch {}
      finish(new Error("Storage timeout"));
    }, 3000);
    function finish(error, data) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      db?.close();
      if (error) reject(error);
      else resolve(data);
    }
    try {
      const open = indexedDB.open("speed-bingo-first-orders", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("orders");
      open.onerror = () => finish(open.error);
      open.onsuccess = () => {
        db = open.result;
        if (settled) { db.close(); return; }
        try {
          tx = db.transaction("orders", candidate ? "readwrite" : "readonly");
          const store = tx.objectStore("orders");
          const request = store.get(gameId);
          let order;
          tx.onabort = () => finish(tx.error || new Error("Storage aborted"));
          tx.oncomplete = () => finish(null, order);
          request.onsuccess = () => {
            order = request.result;
            if (order === undefined && candidate) {
              order = candidate;
              store.add(order, gameId);
            }
          };
        } catch (error) { finish(error); }
      };
    } catch (error) { finish(error); }
  });
}

async function restoreOrder(gameId, called, memory) {
  const key = String(gameId);
  let order = memory?.gameId === key ? memory.sequence : null;
  if (!order) {
    try { order = await readGameOrder(key); }
    catch { console.warn("Game storage unavailable. Keep this tab open."); }
    if (!order) {
      try {
        const old = JSON.parse(localStorage.getItem(getAuthenticPacingLockKey(key)));
        if (old && String(old.gameId) === key) order = old.sequence;
      } catch {}
      if (!order) {
        try { order = JSON.parse(localStorage.getItem(getPacingSequenceStorageKey(key))); } catch {}
      }
    }
  }
  if (!order) return null;
  const normalized = Array.isArray(order) ? order.map(ballKey) : [];
  if (normalized.length !== 75 || normalized.includes("") || new Set(normalized).size !== 75 ||
      !called.every((ball,i) => ballKey(ball) === normalized[i])) {
    throw new Error("Saved order conflicts with game history. Draw stopped.");
  }
  return {gameId:key, sequence:normalized};
}

export default function BingoGame() {

  const { id } = useParams();

  const navigate = useNavigate();

  const location = useLocation();

  const passedGame = location.state?.game;

  // ============================================================
// 🎙️ GET PERMANENT CASHIER VOICE
// ============================================================

function getSavedCashierVoice() {
  try {
    const currentUserRaw =
      localStorage.getItem("currentUser");

    if (!currentUserRaw) {
      return "recorded-oromo";
    }

    const currentUser =
      JSON.parse(currentUserRaw);

    const cashierId = currentUser?.username;

    if (!cashierId) {
      return "recorded-oromo";
    }

    const voiceKey =
      `cashier_voice_selection_${cashierId}`;

    const savedVoice =
      readGameSetting(voiceKey);

    const validVoices = [
      "recorded-oromo",
      "voice2",
      "voice3",
      "voice4",
      "voice5",
      "voice6",
    ];

    if (validVoices.includes(savedVoice)) {
      console.log(
        "🎙️ INITIAL CASHIER VOICE:",
        savedVoice
      );

      return savedVoice;
    }

    return "recorded-oromo";

  } catch (error) {
    console.error(
      "❌ FAILED TO LOAD CASHIER VOICE:",
      error
    );

    return "recorded-oromo";
  }
}

  const [game, setGame] = useState(() => {
  const initialVoice = getSavedCashierVoice();

  const matchesRoute =
    passedGame &&
    String(passedGame.game_id ?? passedGame.id) === String(id);

  const initialGame = matchesRoute ? passedGame : {};

  return {
    ...initialGame,

    id: id || "101",
    game_id: id,

    prize:
      initialGame.prize ??
      initialGame.netIncome ??
      "00 Birr",

    cashier:
      initialGame.cashier ??
      initialGame.cashier_id,

    house:
      initialGame.house ??
      initialGame.house_id,

    commissionDeducted:
      initialGame.commissionDeducted ??
      initialGame.commission_deducted ??
      initialGame.house_commission,

    soldCartelas:
      initialGame.soldCartelas ??
      initialGame.sold_cartelas ??
      [],

    voiceMode: initialVoice,

    speechLang:
      initialVoice === "recorded-oromo"
        ? "om-ET"
        : "en-US",

    language: "en",
  };
});

  // ============================================================
// 🎙️ PERMANENT VOICE FOR THIS CASHIER
// ============================================================



  // ============================================================
// 🎙️ LOAD SAVED VOICE FOR THIS CASHIER
// ============================================================


  const [loading, setLoading] = useState(true);

  const { t } = useLanguage();

  const [current, setCurrent] = useState("");
  const [called, setCalled] = useState([]);

  const [paused, setPaused] = useState(true);
  const [speed, setSpeed] = useState(5);
  const [cartelaId, setCartelaId] = useState("");
  const [recentPrizeHistory, setRecentPrizeHistory] = useState([]);
const [isInternetOffline, setIsInternetOffline] = useState(
  !navigator.onLine
);

const [networkStatus, setNetworkStatus] = useState(
  navigator.onLine ? "good" : "offline"
);

// =====================================================
// NETWORK QUALITY MONITOR
// =====================================================
useEffect(() => {
  let mounted = true;
  let timer;

  const checkNetwork = async () => {
    if (!navigator.onLine) {
      if (mounted) setNetworkStatus("offline");
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const startedAt = performance.now();

    try {
      const response = await fetch(
        `${API_URL}/games/active/${id}`,
        {
          method: "GET",
          cache: "no-store",
          signal: controller.signal
        }
      );

      const elapsed = performance.now() - startedAt;

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      if (mounted) {
        setNetworkStatus(elapsed >= 2500 ? "unstable" : "good");
      }
    } catch (error) {
      if (mounted) {
        setNetworkStatus("unstable");
      }
    } finally {
      clearTimeout(timeout);
      if (mounted) {
        timer = setTimeout(checkNetwork, 15000);
      }
    }
  };

  const handleOffline = () => setNetworkStatus("offline");
  const handleOnline = () => checkNetwork();

  window.addEventListener("offline", handleOffline);
  window.addEventListener("online", handleOnline);

  checkNetwork();

  return () => {
    mounted = false;
    clearTimeout(timer);
    window.removeEventListener("offline", handleOffline);
    window.removeEventListener("online", handleOnline);
  };
}, [id]);

const [showInternetRestored, setShowInternetRestored] =
  useState(false);
 
  const [winnerMessage, setWinnerMessage] = useState("");
  const [checkedCartela, setCheckedCartela] = useState(null);
  const [verificationStatus, setVerificationStatus] = useState(""); 
// ============================================================
// 🎵 NEXT BINGO AUDIO PRELOADER
// Keeps the next ball's MP3 ready before it is displayed.
// ============================================================
// ============================================================
// 🎵 NEXT BINGO BALL / AUDIO PRELOAD
// ============================================================
const nextBingoBallRef = useRef(null);
const nextBingoAudioRef = useRef(null);
const nextBingoAudioPathRef = useRef(null);
const nextBingoAudioReadyRef = useRef(false);
const [showPrizeHistory, setShowPrizeHistory] = useState(false);
  const [cageBalls, setCageBalls] = useState(INITIAL_BALLS);
 const [blinkingNumber, setBlinkingNumber] = useState(null);

const firstGamePlayRef = useRef(true);
const bingoBlinkIntervalRef = useRef(null);
const bingoBlinkTimeoutRef = useRef(null);
const winningCallTargetRef = useRef(null);
// ==========================================================
// 🎰 FIRST GAME ROLLING EFFECT
// Runs ONLY once at the beginning of each new game
// ==========================================================
// ==========================================================
// 🎰 RANDOM BINGO NUMBER BLINK
// ONLY ON FIRST PLAY OF A NEW GAME
// ==========================================================

// ==========================================================
// 🎰 RANDOM BINGO BOARD BLINK
// ONLY DURING INITIAL SHUFFLE
// ==========================================================

const startRandomBingoBlink = () => {
  // Only first play of a NEW game
  if (!firstGamePlayRef.current) {
    return;
  }

  // Clean up anything left over
  if (bingoBlinkTimeoutRef.current) {
    clearTimeout(bingoBlinkTimeoutRef.current);
    bingoBlinkTimeoutRef.current = null;
  }

  if (bingoBlinkIntervalRef.current) {
    clearInterval(bingoBlinkIntervalRef.current);
    bingoBlinkIntervalRef.current = null;
  }

  console.log("🎰 BOARD BLINK TIMER STARTED");

  // Wait 2 seconds
  bingoBlinkTimeoutRef.current = setTimeout(() => {

    if (stateRef.current.paused) {
      console.log("⏸️ BLINK NOT STARTED - GAME PAUSED");
      return;
    }

    if (!firstGamePlayRef.current) {
      return;
    }

    console.log("🎰 RANDOM NUMBER BLINK STARTED");

    bingoBlinkIntervalRef.current = setInterval(() => {

      if (
        stateRef.current.paused ||
        !firstGamePlayRef.current
      ) {
        return;
      }

      const randomNumber =
        Math.floor(Math.random() * 75) + 1;

      setBlinkingNumber(randomNumber);

    }, 50);

  }, 100);
};


const stopRandomBingoBlink = () => {

  console.log("🛑 STOPPING RANDOM NUMBER BLINK");

  if (bingoBlinkTimeoutRef.current) {
    clearTimeout(bingoBlinkTimeoutRef.current);
    bingoBlinkTimeoutRef.current = null;
  }

  if (bingoBlinkIntervalRef.current) {
    clearInterval(bingoBlinkIntervalRef.current);
    bingoBlinkIntervalRef.current = null;
  }

  setBlinkingNumber(null);

  // IMPORTANT:
  // This game has now used its initial rolling effect.
  firstGamePlayRef.current = false;
};
  const hasAnnouncedLetsGo = useRef(false);
  const animationRef = useRef(null);
  const shuffleAudioRef = useRef(null);
  const sequenceRef = useRef(null);
  const isDrawingBallRef = useRef(false);
  const loopTimeoutRef = useRef(null);
const audioGenerationInProgressRef = useRef(false);
const audioLoadingRef = useRef(false);
  const remainingNumbersRef = useRef(Array.from({ length: 75 }, (_, i) => i + 1));
 const lastGenerationTimeRef = useRef(0);
 const startupTimeoutRef = useRef(null);
  const activeAudioRef = useRef(null);
  const pausedAudioRef = useRef(null);
  const audioTimeoutRef = useRef(null);
  const audioGenerationRef = useRef(0);
  const calledRef = useRef(called);
  const stateRef = useRef({ called, paused, speed, current, game });
  const [volume, setVolume] = useState(0.7);
  const volumeRef = useRef(0.7);
  const {
  isShuffling,
  startShuffle,
  stopShuffle,
} = useShuffleControl({
  canShuffle: paused,
  volume,
  onBlink: setBlinkingNumber,
});
 const [audioCurrentTime, setAudioCurrentTime] = useState(0);
const [audioDuration, setAudioDuration] = useState(0);
const preloadedVoicesCacheRef = useRef({}); // Tracks { [path]: audioObject }

  const selectedWinningPattern =
  location.state?.winningPatternCount ??
  location.state?.game?.winningPatternCount ??
  1;
  const [activeWinningPattern, setActiveWinningPattern] =
  useState(selectedWinningPattern);

  const [showSoldCartelas, setShowSoldCartelas] = useState(false);
 
const [prizeHistory, setPrizeHistory] = useState([]);
const [loadingPrizeHistory, setLoadingPrizeHistory] = useState(false);

const loadPrizeHistory = async () => {
  try {
    setLoadingPrizeHistory(true);

    const currentGameId =
      stateRef.current?.game?.game_id ||
      stateRef.current?.game?.id ||
      id ||
      "";

    const response = await fetch(
      `${API_URL}/games/recent-prizes?limit=3&excludeGameId=${encodeURIComponent(
        currentGameId
      )}`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    const history = Array.isArray(data?.prizes)
      ? data.prizes
      : [];

    setPrizeHistory(history);

  } catch (error) {
    console.error(
      "❌ FAILED TO LOAD PRIZE HISTORY:",
      error
    );

    setPrizeHistory([]);

  } finally {
    setLoadingPrizeHistory(false);
  }
};

const soldCartelaSource =
  Array.isArray(passedGame?.soldCartelas)
    ? passedGame.soldCartelas
    : Array.isArray(game?.soldCartelas)
      ? game.soldCartelas
      : [];

const soldCartelaIds = soldCartelaSource
  .map(cartela =>
    Number(
      typeof cartela === "object"
        ? cartela.id
        : cartela
    )
  )
  .filter(Number.isFinite)
  .sort((a, b) => a - b);


// ============================================================
// 🏆 LOAD PRIZE HISTORY
// No 5-second polling
// ============================================================
useEffect(() => {
  loadPrizeHistory();
}, [id]);
const [voiceSpeed, setVoiceSpeed] = useState(1.0);
const voiceSpeedRef = useRef(1.0);
const TARGET_GENERATION_INTERVAL_MS = 400;
const [winningCells, setWinningCells] = useState([]);
const [displayedWinningPatterns, setDisplayedWinningPatterns] = useState([]);
const audioContextRef = useRef(null);
const audioSourceRef = useRef(null);
const bassFilterRef = useRef(null);
const [showGameControls, setShowGameControls] = useState(false);
const SHUFFLE_PLAYED_KEY = "bingo_shuffle_played";
const pendingBingoCallRef = useRef(null);
const playPauseActionRef = useRef(0);
// Add this near your other useRef allocations at the top

const verificationInProgressRef = useRef(false);
const resumeAfterGenerationRef = useRef(false);
const [voiceDepth, setVoiceDepth] = useState(() => {
  const cashierId = localStorage.getItem("logged_in_cashier");

  if (!cashierId) return 0;

  const saved = readGameSetting(
    `cashier_voice_depth_${cashierId}`
  );

  return saved !== null ? Number(saved) : 0;
});
useEffect(() => {
  voiceDepthRef.current = voiceDepth;

  // Change bass immediately if audio is currently playing
  if (bassFilterRef.current) {
    bassFilterRef.current.gain.value = voiceDepth * 0.8;

    console.log(
      "🎙️ LIVE VOICE DEPTH:",
      voiceDepth,
      "BASS GAIN:",
      voiceDepth * 0.8
    );
  }

  // Save for this cashier
  const cashierId = localStorage.getItem("logged_in_cashier");

  if (cashierId) {
    saveGameSetting(
      `cashier_voice_depth_${cashierId}`,
      String(voiceDepth)
    );
  }
}, [voiceDepth]);
const voiceDepthRef = useRef(voiceDepth);
const winningPatternAnimationRef = useRef(null);
const winningPatternIndexRef = useRef(0);
// ============================================================
// 🏆 WINNING PATTERN PREVIEW ANIMATION
// Shows EVERY possible winning pattern combination
// ============================================================
useEffect(() => {
  if (!activeWinningPattern) {
    setDisplayedWinningPatterns([]);
    winningPatternIndexRef.current = 0;

    if (winningPatternAnimationRef.current !== null) {
      clearTimeout(winningPatternAnimationRef.current);
      winningPatternAnimationRef.current = null;
    }
    return;
  }

  // ============================================================
  // 1. BASE PATTERNS GENERATION
  // ============================================================

  const horizontalPatterns = [];
  for (let row = 0; row < 5; row++) {
    const cells = [];
    for (let col = 0; col < 5; col++) {
      cells.push(`${row}-${col}`);
    }
    horizontalPatterns.push(cells);
  }

  const verticalPatterns = [];
  for (let col = 0; col < 5; col++) {
    const cells = [];
    for (let row = 0; row < 5; row++) {
      cells.push(`${row}-${col}`);
    }
    verticalPatterns.push(cells);
  }

  const diagonalPatterns = [
    ["0-0", "1-1", "2-2", "3-3", "4-4"],
    ["0-4", "1-3", "2-2", "3-1", "4-0"],
  ];

  const cornerPatterns = [
    ["0-0", "0-4", "4-0", "4-4"],
    ["1-1", "1-3", "3-1", "3-3"],
  ];

  const fullHousePattern = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      fullHousePattern.push(`${row}-${col}`);
    }
  }

  // 14 distinct patterns total in the pool
  const basePatternsPool = [
    ...horizontalPatterns,
    ...verticalPatterns,
    ...diagonalPatterns,
    ...cornerPatterns,
  ];

  // ============================================================
  // 2. DETERMINE COMBINATIONS BASED ON SELECTION
  // ============================================================

  let combinations = [];
  const choice = String(activeWinningPattern).toLowerCase().trim();

  if (choice === "horizontal" || choice === "row" || choice === "rows") {
    combinations = horizontalPatterns;
  } else if (choice === "vertical" || choice === "column" || choice === "columns") {
    combinations = verticalPatterns;
  } else if (choice === "diagonal" || choice === "diagonals") {
    combinations = diagonalPatterns;
  } else if (choice === "corners" || choice === "corner") {
    combinations = cornerPatterns;
  } else if (choice === "full_house" || choice === "fullhouse") {
    combinations = [fullHousePattern];
  } else {
    // ============================================================
    // NUMERIC PATTERN CHOICE (Handles 1 to 10+ Patterns)
    // ============================================================
    const requiredCount = Math.max(1, Number(activeWinningPattern) || 1);

    // Generate unique sliding combinations of size `requiredCount` (including 10)
    for (let start = 0; start < basePatternsPool.length; start++) {
      const combinedCells = [];

      for (let offset = 0; offset < requiredCount; offset++) {
        const index = (start + offset) % basePatternsPool.length;
        combinedCells.push(...basePatternsPool[index]);
      }

      // De-duplicate cells for this specific combination
      combinations.push([...new Set(combinedCells)]);
    }
  }

  console.log(
    `🏆 PATTERN CHOICE: ${activeWinningPattern} | GENERATED COMBINATIONS:`,
    combinations.length
  );

  // ============================================================
  // 3. ANIMATION LOOP
  // ============================================================

  winningPatternIndexRef.current = 0;

  const showNextCombination = () => {
    if (stateRef.current.paused || !combinations.length) {
      winningPatternAnimationRef.current = null;
      return;
    }

    const currentIndex = winningPatternIndexRef.current;
    const currentCombination = combinations[currentIndex];

    setDisplayedWinningPatterns(currentCombination);

    winningPatternIndexRef.current = (currentIndex + 1) % combinations.length;

    winningPatternAnimationRef.current = setTimeout(() => {
      winningPatternAnimationRef.current = null;
      showNextCombination();
    }, 1000);
  };

  if (!stateRef.current.paused) {
    showNextCombination();
  }

  // ============================================================
  // CLEANUP
  // ============================================================

  return () => {
    if (winningPatternAnimationRef.current !== null) {
      clearTimeout(winningPatternAnimationRef.current);
      winningPatternAnimationRef.current = null;
    }
  };
}, [activeWinningPattern, paused]);


const nextGenerationTimeRef = useRef(null);
// Add this near your other useRef anchors at the top of your file
const audioFailsafeTimeoutRef = useRef(null);


const cashierId =
  localStorage.getItem("logged_in_cashier");

const [callInterval, setCallInterval] = useState(() => {
  const saved = cashierId
    ? readGameSetting(
        `cashier_call_speed_${cashierId}`
      )
    : null;

  return saved !== null
    ? Number(saved)
    : 5;
});

const callIntervalRef = useRef(
  cashierId
    ? Number(
        readGameSetting(
          `cashier_call_speed_${cashierId}`
        )
      ) || 5
    : 5
);

const callIntervalTimerRef = useRef(null);


const playPauseGenerationRef = useRef(0);
const generationCancelRef = useRef(0);

// 🔄 LOAD CASHIER SPEED

const gameRunIdRef = useRef(0);
const hasPlayedShuffleRef = useRef(false);
const callIntervalChangeRef = useRef(null);
  // ============================================
  // CALL NUMBER API (prevents spam)
  // ============================================

const [callIntervalTimeLeft, setCallIntervalTimeLeft] = useState(0);


  
  // ============================================
  // VOICE SPEED
  // ============================================
  const decreaseVoiceSpeed = () => {
    setVoiceSpeed(prev => Math.max(0.5, +(prev - 0.1).toFixed(1)));
  };

  const increaseVoiceSpeed = () => {
    setVoiceSpeed(prev => Math.min(2.0, +(prev + 0.1).toFixed(1)));
  };
// Dynamic countdown tracking for the interval pacing delay between numbers
// Synchronizes the countdown state loop every full second
useEffect(() => {
  if (paused || loopTimeoutRef.current === null) {
    setCallIntervalTimeLeft(0);
    return;
  }

  const targetTime = Date.now() + (Number(callIntervalRef.current) * 1000);
  
  // Set interval to update every 1000 milliseconds (1 second) instead of 100ms
  const timer = setInterval(() => {
    const remaining = Math.max(0, (targetTime - Date.now()) / 1000);
    setCallIntervalTimeLeft(remaining);
    
    if (remaining <= 0) {
      clearInterval(timer);
    }
  }, 1000);

  return () => clearInterval(timer);
}, [current, paused, callInterval]);



  useEffect(() => {
  console.log("🧹 NEW GAME DETECTED:", id);

  generationCancelRef.current++;

  isDrawingBallRef.current = false;

  if (loopTimeoutRef.current) {
    clearTimeout(loopTimeoutRef.current);
    loopTimeoutRef.current = null;
  }

  if (audioFailsafeTimeoutRef.current) {
    clearTimeout(audioFailsafeTimeoutRef.current);
    audioFailsafeTimeoutRef.current = null;
  }

  if (startupTimeoutRef.current) {
    clearTimeout(startupTimeoutRef.current);
    startupTimeoutRef.current = null;
  }

  lastGenerationTimeRef.current = 0;

  sequenceRef.current = null;
  seenBallsRef.current.clear();

  calledRef.current = [];

  remainingNumbersRef.current =
    Array.from({ length: 75 }, (_, i) => i + 1);

  stopAllActiveAudio();

  console.log("✅ GAME ENGINE RESET COMPLETE");
}, [id]);
useEffect(() => {
  if (!cashierId) return;

  callIntervalRef.current = callInterval;

  saveGameSetting(
    `cashier_call_speed_${cashierId}`,
    String(callInterval)
  );

  console.log(
    "💾 CALL SPEED APPLIED:",
    cashierId,
    callInterval
  );
}, [callInterval, cashierId]);


// ============================================================
// 🎙️ LOAD PERMANENT VOICE FOR THIS CASHIER
// ============================================================

useEffect(() => {
  const currentUserRaw =
    localStorage.getItem("currentUser");

  if (!currentUserRaw) {
    console.log(
      "🎙️ NO CURRENT USER — DEFAULTING TO OROMO"
    );
    return;
  }

  let currentUser;

  try {
    currentUser = JSON.parse(currentUserRaw);
  } catch (error) {
    console.error(
      "❌ FAILED TO READ CURRENT USER:",
      error
    );
    return;
  }

  // Only use the cashier username
  const cashierId = currentUser?.username;

  if (!cashierId) {
    console.log(
      "🎙️ NO CASHIER USERNAME — DEFAULTING TO OROMO"
    );
    return;
  }

  const voiceKey =
    `cashier_voice_selection_${cashierId}`;

  const savedVoice =
    readGameSetting(voiceKey);

  console.log(
    "🎙️ PERMANENT CASHIER VOICE CHECK:",
    {
      cashier: cashierId,
      voiceKey,
      savedVoice,
    }
  );

  if (
    savedVoice &&
    [
      "recorded-oromo",
      "voice2",
      "voice3",
      "voice4",
      "voice5",
      "voice6",
    ].includes(savedVoice)
  ) {
    setGame((prev) => ({
      ...prev,
      voiceMode: savedVoice,
      speechLang:
        savedVoice === "recorded-oromo"
          ? "om-ET"
          : "en-US",
    }));

    console.log(
      "✅ PERMANENT VOICE RESTORED:",
      savedVoice
    );
  } else {
    console.log(
      "🎙️ NO SAVED VOICE — OROMO REMAINS DEFAULT"
    );
  }
}, []);





  // ============================================
  // RETURN JSX
  // ============================================

  useEffect(() => {
    stateRef.current = { called, paused, speed, current, game };
  }, [called, paused, speed, current, game]);
  useEffect(() => {
  voiceSpeedRef.current = voiceSpeed;

  if (activeAudioRef.current) {
    activeAudioRef.current.playbackRate = voiceSpeed;
  }
}, [voiceSpeed]);

  // --- Fetch Active Game from Backend ---
// Add with your other refs at the top of the component
const fetchingGameRef = useRef(false);

// --- Fetch Active Game from Backend ---
useEffect(() => {
  async function fetchGameData() {
    if (fetchingGameRef.current) return;

    fetchingGameRef.current = true;

    const maxAttempts = 10;
    const retryDelay = 150;

    try {
      // =====================================================
      // OFFLINE MODE — LOAD GAME FROM INDEXEDDB
      // =====================================================
      if (!navigator.onLine) {
        console.log(
          "📴 OFFLINE MODE — LOADING GAME FROM INDEXEDDB:",
          id
        );

        const localGame = await offlineDB.games.get(String(id));

        if (!localGame) {
          console.error(
            "❌ OFFLINE GAME NOT FOUND IN INDEXEDDB:",
            id
          );
          return;
        }

        console.log(
          "💾 OFFLINE GAME LOADED:",
          localGame
        );

        // ================================================
        // RESTORE GAME
        // ================================================
        setGame(prev => {
          const restoredVoiceMode =
            localGame.voice_mode ||
            localGame.voiceMode ||
            prev.voiceMode ||
            "recorded";

          const restoredSpeechLang =
            localGame.speech_lang ||
            localGame.speechLang ||
            prev.speechLang ||
            "en-US";

          const restoredVoiceSpeed =
            localGame.voice_speed ||
            localGame.voiceSpeed ||
            prev.voiceSpeed ||
            1;

          return {
            ...prev,

            id:
              localGame.game_id ||
              localGame.id ||
              id,

            game_id:
              localGame.game_id ||
              localGame.id ||
              id,

            date:
              localGame.date ||
              localGame.created_at,

            created_at:
              localGame.created_at,

            game_date:
              localGame.game_date ||
              localGame.created_at,

            cashier:
              localGame.cashier ||
              localGame.cashier_id,

            cashier_id:
              localGame.cashier_id ||
              localGame.cashier,

            house:
              localGame.house ||
              localGame.house_id,

            house_id:
              localGame.house_id ||
              localGame.house,

            bet:
              Number(localGame.bet) || 0,

            grossIncome:
              Number(localGame.grossIncome) || 0,

            // ============================================
            // NET INCOME
            // ============================================
            netIncome:
              Number(
                localGame.netIncome ??
                localGame.prize ??
                0
              ),

            prize:
              Number(
                localGame.prize ??
                localGame.netIncome ??
                0
              ),

            commission:
              Number(localGame.commission) || 0,

            commissionDeducted:
              Number(
                localGame.commissionDeducted ??
                localGame.commission_deducted ??
                0
              ),

            house_commission:
              Number(
                localGame.house_commission ??
                localGame.commissionDeducted ??
                0
              ),

            status:
              localGame.status ||
              "Active",

            // ============================================
            // SOLD CARTELAS
            // ============================================
            soldCartelas:
              localGame.soldCartelas ||
              prev.soldCartelas ||
              passedGame?.soldCartelas ||
              [],

            cardsSold:
              Number(
                localGame.cardsSold ??
                localGame.cards_sold ??
                0
              ),

            cards_sold:
              Number(
                localGame.cards_sold ??
                localGame.cardsSold ??
                0
              ),

            // ============================================
            // PATTERNS
            // ============================================
            selectedPatterns:
              localGame.selectedPatterns ||
              [],

            winningPatternCount:
              Number(
                localGame.winningPatternCount || 0
              ),

            // ============================================
            // VOICE
            // ============================================
            voiceMode:
              restoredVoiceMode,

            speechLang:
              restoredSpeechLang,

            voiceSpeed:
              restoredVoiceSpeed,
          };
        });

        // =================================================
        // RESTORE CALLED BALLS FROM INDEXEDDB
        // =================================================
        const localBalls =
          await offlineDB.calledBalls
            .where("game_id")
            .equals(String(id))
            .sortBy("called_at");

        /*
         * Your generateNumber() stores the actual number
         * in IndexedDB.
         *
         * Convert it back to the same format used by
         * your existing online called-number state:
         *
         * B3, I24, N37, G52, O67
         */
        const restoredCalled = localBalls.map(ball => {
          const number = Number(ball.number);

          let letter = "";

          if (number >= 1 && number <= 15) {
            letter = "B";
          } else if (number >= 16 && number <= 30) {
            letter = "I";
          } else if (number >= 31 && number <= 45) {
            letter = "N";
          } else if (number >= 46 && number <= 60) {
            letter = "G";
          } else if (number >= 61 && number <= 75) {
            letter = "O";
          }

          return `${letter}${number}`;
        });

        console.log(
          "💾 OFFLINE CALLED NUMBERS:",
          restoredCalled
        );

        // ================================================
        // RESTORE REACT STATE
        // ================================================
        setCalled(restoredCalled);

        // ================================================
        // RESTORE REF USED BY generateNumber()
        // ================================================
        calledRef.current = restoredCalled;

        // ================================================
        // RESTORE CURRENT BALL
        // ================================================
        if (restoredCalled.length > 0) {
          setCurrent(
            restoredCalled[
              restoredCalled.length - 1
            ]
          );
        } else {
          setCurrent(null);
        }

        // ================================================
        // REBUILD REMAINING NUMBERS
        // ================================================
        const calledNumberValues = new Set(
          localBalls.map(ball =>
            Number(ball.number)
          )
        );

        const allNumbers = Array.from(
          { length: 75 },
          (_, index) => index + 1
        );

        const remainingNumbers =
          allNumbers.filter(
            number =>
              !calledNumberValues.has(number)
          );

        remainingNumbersRef.current =
          remainingNumbers;

        // ================================================
        // LOG OFFLINE RESTORE
        // ================================================
        console.log(
          "📦 RESTORED CALLED COUNT:",
          restoredCalled.length
        );

        console.log(
          "📦 RESTORED LAST BALL:",
          restoredCalled.length > 0
            ? restoredCalled[
                restoredCalled.length - 1
              ]
            : null
        );

        console.log(
          "📦 REMAINING NUMBERS:",
          remainingNumbers.length
        );

        console.log(
          "✅ OFFLINE GAME RESTORE COMPLETE:",
          id
        );

        // ================================================
        // IMPORTANT:
        // DO NOT CALL SERVER WHILE OFFLINE
        // ================================================
        return;
      }

      // =====================================================
      // ONLINE MODE — KEEP YOUR EXISTING SERVER LOGIC
      // =====================================================
      for (
        let attempt = 1;
        attempt <= maxAttempts;
        attempt++
      ) {
        console.log(
          `🔥 FETCH ACTIVE GAME: ${id} (attempt ${attempt}/${maxAttempts})`
        );

        const response = await fetch(
          `${API_URL}/games/active/${id}`
        );

        // ================================================
        // GAME FOUND
        // ================================================
        if (response.ok) {
          const data = await response.json();

          console.log(
            "✅ ACTIVE GAME FROM BACKEND:",
            data
          );

          console.log(
            "🎱 CALLED NUMBERS FROM BACKEND:",
            data.calledNumbers
          );

          setGame(prev => {
  // 🎙️ CASHIER VOICE IS LOCAL — NEVER TAKE IT FROM GAME/BACKEND
  const savedVoice = getSavedCashierVoice();

  const restoredSpeechLang =
    savedVoice === "recorded-oromo"
      ? "om-ET"
      : "en-US";
            const restoredVoiceSpeed =
              data.voice_speed ||
              data.voiceSpeed ||
              prev.voiceSpeed ||
              1;

            return {
              ...prev,

              id:
                data.game_id,

              game_id:
                data.game_id,

              date:
                data.date,

              cashier:
                data.cashier,

              house:
                data.house,

              bet:
                data.bet,

              prize:
                data.prize,

              // Keep Net available online too
              netIncome:
                data.netIncome ??
                data.prize,

              commission:
                data.commission,

              commissionDeducted:
                data.commission_deducted,

              status:
                data.status,

              // =========================================
              // KEEP SOLD CARTELAS
              // =========================================
              soldCartelas:
                data.soldCartelas ??
                data.sold_cartelas ??
                prev.soldCartelas ??
                passedGame?.soldCartelas ??
                [],

              voiceMode:
  savedVoice,

speechLang:
  restoredSpeechLang,

              voiceSpeed:
                restoredVoiceSpeed,
            };
          });

          // ==========================================
          // RESTORE CALLED NUMBERS AFTER REFRESH
          // ==========================================

          const restoredCalled =
            Array.isArray(data.calledNumbers)
              ? data.calledNumbers
              : [];

          // ==========================================
          // RESTORE REACT STATE
          // ==========================================

          setCalled(restoredCalled);

          // ==========================================
          // RESTORE REF
          // ==========================================

          calledRef.current =
            restoredCalled;

          // ==========================================
          // RESTORE LAST CALLED NUMBER
          // ==========================================

          if (restoredCalled.length > 0) {
            setCurrent(
              restoredCalled[
                restoredCalled.length - 1
              ]
            );
          } else {
            setCurrent(null);
          }

          // ==========================================
          // REBUILD REMAINING NUMBERS
          // ==========================================

          const calledNumberValues =
            new Set(
              restoredCalled.map(ball => {
                const parts =
                  ball.trim().split(/\s+/);

                return Number(parts[1]);
              })
            );

          const allNumbers =
            Array.from(
              { length: 75 },
              (_, index) => index + 1
            );

          const remainingNumbers =
            allNumbers.filter(
              number =>
                !calledNumberValues.has(number)
            );

          remainingNumbersRef.current =
            remainingNumbers;

          // ==========================================
          // LOG RESTORE
          // ==========================================

          console.log(
            "📦 RESTORED CALLED COUNT:",
            restoredCalled.length
          );

          console.log(
            "📦 RESTORED LAST BALL:",
            restoredCalled.length > 0
              ? restoredCalled[
                  restoredCalled.length - 1
                ]
              : null
          );

          console.log(
            "📦 REMAINING NUMBERS:",
            remainingNumbers.length
          );

          // ==========================================
          // SUCCESS
          // ==========================================

          return;
        }

        // ==============================================
        // GAME NOT READY
        // ==============================================

        if (response.status === 404) {
          console.log(
            `⏳ GAME NOT READY — retrying in ${retryDelay}ms...`
          );

          if (attempt < maxAttempts) {
            await new Promise(resolve =>
              setTimeout(
                resolve,
                retryDelay
              )
            );
          }

          continue;
        }

        // ==============================================
        // OTHER SERVER ERROR
        // ==============================================

        console.error(
          "❌ ACTIVE GAME REQUEST FAILED:",
          response.status
        );

        return;
      }

      console.error(
        `❌ GAME ${id} NOT FOUND AFTER ${maxAttempts} ATTEMPTS`
      );

    } catch (err) {
      console.error(
        "ACTIVE GAME FETCH ERROR:",
        err
      );

    } finally {
      fetchingGameRef.current = false;
    }
  }

  fetchGameData();
}, [id]);
// --- Cleanup on Unmount ---
useEffect(() => {
  return () => {
    stopAllActiveAudio();

    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }

    if (audioTimeoutRef.current) {
      clearTimeout(audioTimeoutRef.current);
      audioTimeoutRef.current = null;
    }

    if (audioFailsafeTimeoutRef.current) {
      clearTimeout(audioFailsafeTimeoutRef.current);
      audioFailsafeTimeoutRef.current = null;
    }

    if (startupTimeoutRef.current) {
      clearTimeout(startupTimeoutRef.current);
      startupTimeoutRef.current = null;
    }
  };
}, []);

// ============================
// SOCKET.IO REAL-TIME NUMBERS
// ============================
const socketRef = useRef(null);
const seenBallsRef = useRef(new Set());

useEffect(() => {
  if (!id) return;

  seenBallsRef.current.clear();

  if (!socketRef.current) {
    socketRef.current = io(
      "https://bingo-backend-ccn6.onrender.com",
      {
        transports: ["websocket"],
        reconnection: true,
      }
    );
  }

 const socket = socketRef.current;

const handleConnect = () => {
  console.log("🔌 CONNECTED:", socket.id);

  socket.emit("join-game", id);

  console.log(
    "🎱 JOINED GAME:",
    id
  );
};

// 🏆 RECEIVE WINNING PATTERN FROM CASHIER
const handleWinningPattern = ({ gameId, pattern }) => {
  if (gameId !== id) return;

  console.log(
    `🏆 WINNING PATTERN RECEIVED: Pattern ${pattern}`
  );

  setActiveWinningPattern(Number(pattern));
};

socket.on("winning-pattern-selected", handleWinningPattern);
 const handleNumberCalled = ({ gameId, ball }) => {

  if (gameId !== id) {
    console.log(
      "⚠️ WRONG GAME IGNORED:",
      gameId
    );
    return;
  }

  if (seenBallsRef.current.has(ball)) {
    console.log(
      "⚠️ DUPLICATE IGNORED:",
      ball
    );
    return;
  }

  seenBallsRef.current.add(ball);

  console.log(
    "📡 SOCKET NUMBER RECEIVED:",
    {
      socket: socket.id,
      game: gameId,
      ball
    }
  );

  setCalled(prev => {

    if (prev.includes(ball)) {
      return prev;
    }

    return [...prev, ball];
  });

  setCurrent(ball);
};
  socket.on("connect", handleConnect);
  socket.on(
    "number-called",
    handleNumberCalled
  );

  if (socket.connected) {
    handleConnect();
  }

  
  return () => {
  console.log(
    "🧹 CLEANING GAME SOCKET:",
    id
  );

  socket.off(
    "connect",
    handleConnect
  );

  socket.off(
    "number-called",
    handleNumberCalled
  );

  socket.off(
    "winning-pattern-selected",
    handleWinningPattern
  );

  if (socket.connected) {
    socket.emit(
      "leave-game",
      id
    );
  }
};
}, [id]);
  // --- Audio & Voice Initialization ---
 useEffect(() => {
  try {
    const AudioContext =
      window.AudioContext || window.webkitAudioContext;

    if (AudioContext) {
      const ctx = new AudioContext();

      shuffleAudioRef.current = {
        play: () => {
          if (ctx.state === "suspended") {
            ctx.resume();
          }

          const bufferSize = Math.floor(ctx.sampleRate * 1.5);

          const buffer = ctx.createBuffer(
            1,
            bufferSize,
            ctx.sampleRate
          );

          const data = buffer.getChannelData(0);

          for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
          }

          const noise = ctx.createBufferSource();
          noise.buffer = buffer;

          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.value = 1000;
          filter.Q.value = 3;

          const gain = ctx.createGain();

          gain.gain.setValueAtTime(
            0.5,
            ctx.currentTime
          );

          gain.gain.exponentialRampToValueAtTime(
            0.01,
            ctx.currentTime + 1.5
          );

          noise.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);

          noise.start();

          return new Promise((resolve) => {
            setTimeout(() => {
              if (
                typeof shuffleAudioRef.current?.onended ===
                "function"
              ) {
                shuffleAudioRef.current.onended();
              }

              resolve();
            }, 1500);
          });
        },

        pause: () => {},

        currentTime: 0,

        onended: null
      };
    }
  } catch (e) {
    console.error(
      "Audio initialization failed:",
      e
    );

    shuffleAudioRef.current = null;
  }

  return () => {
    // ==========================================
    // STOP AFFAN RECORDED OROMO AUDIO
    // ==========================================

    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
        activeAudioRef.current.onended = null;
        activeAudioRef.current.onerror = null;
      } catch (e) {
        console.error("Audio cleanup error:", e);
      }

      activeAudioRef.current = null;
    }

    // ==========================================
    // STOP SHUFFLE AUDIO
    // ==========================================

    if (shuffleAudioRef.current) {
      try {
        shuffleAudioRef.current.pause?.();
        shuffleAudioRef.current.onended = null;
      } catch (e) {
        console.error("Shuffle cleanup error:", e);
      }

      shuffleAudioRef.current = null;
    }
  };
}, []);

// ============================================================
// 🎵 PRELOAD NEXT BINGO VOICE
// Loads the next Oromo MP3 in a SEPARATE audio object.
// This never touches the currently playing audio.
// ============================================================


// ============================================================
// 🛑 AUDIO CLEANUP
// ============================================================

// ============================================================
// 🛑 AUDIO CLEANUP
// ============================================================

// ============================================================
// 🛑 STOP AUDIO COMPLETELY
// Use ONLY when starting a NEW audio call.
// Do NOT use this during pause.
// ============================================================

// ============================================================
// 🛑 AUDIO CLEANUP
// ============================================================

function stopAndResetAudio() {
  const audio = activeAudioRef.current;

  if (!audio) {
    return;
  }

  console.log("🛑 STOPPING AUDIO:", audio.src);

  try {
    // Mark that this is an intentional stop.
    audio._intentionalStop = true;

    audio.pause();

    // This function is for COMPLETELY stopping audio,
    // NOT for pause/resume.
    audio.currentTime = 0;

    audio.onended = null;
    audio.onerror = null;

  } catch (error) {
    console.error("❌ AUDIO CLEANUP ERROR:", error);
  }

  // ==========================================================
  // DISCONNECT WEB AUDIO
  // ==========================================================

  try {
    if (audio._voiceNodes) {

      Object.values(audio._voiceNodes).forEach((node) => {

        try {
          if (
            node &&
            typeof node.disconnect === "function"
          ) {
            node.disconnect();
          }
        } catch (e) {}

      });

      audio._voiceNodes = null;
    }
  } catch (error) {
    console.warn(
      "⚠️ AUDIO NODE CLEANUP ERROR:",
      error
    );
  }

  // ==========================================================
  // CLEAR REFERENCES
  // ==========================================================

  audioSourceRef.current = null;
  bassFilterRef.current = null;

  if (activeAudioRef.current === audio) {
    activeAudioRef.current = null;
  }
}
// ============================================================
// 🎙️ VOICE DEPTH ENGINE
//
// IMPORTANT:
//
// VOICE SPEED and VOICE DEPTH are COMPLETELY INDEPENDENT.
//
// Speed controller:
//      → controls ONLY playbackRate
//
// Depth controller:
//      → controls pitch/bass/body/warmth
//
// Changing depth will NEVER modify the speed controller.
// ============================================================

// ============================================================
// 🎙️ VOICE DEPTH ENGINE
//
// IMPORTANT:
// VOICE SPEED AND VOICE DEPTH ARE COMPLETELY INDEPENDENT.
//
// Speed controller:
//     → controls audio.playbackRate ONLY
//
// Voice Depth:
//     → controls bass
//     → controls chest/body
//     → controls warmth
//     → controls compression
//
// DEPTH NEVER CHANGES playbackRate.
// ============================================================

function applyVoiceDepth(audio) {
  try {
    if (!audio) return null;

    if (!audioContextRef.current) {
      const AudioContextClass =
        window.AudioContext ||
        window.webkitAudioContext;

      if (!AudioContextClass) {
        return null;
      }

      audioContextRef.current =
        new AudioContextClass();
    }

    const ctx = audioContextRef.current;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const depth = Math.max(
      -20,
      Math.min(
        11,
        Number(voiceDepthRef.current) || 0
      )
    );

    // =====================================
    // ALREADY CREATED
    // UPDATE LIVE VALUES
    // =====================================

    if (audio._voiceNodes) {

      audio._voiceNodes.bassFilter.gain.value =
        depth * 3;

      audio._voiceNodes.bodyFilter.gain.value =
        depth * 2;

      audio._voiceNodes.lowMidFilter.gain.value =
        depth * 1.5;

      audio._voiceNodes.warmthFilter.frequency.value =
        depth > 0
          ? 4500
          : 12000;

      audio._voiceNodes.compressor.ratio.value =
        depth > 0
          ? 8
          : 3;

      console.log(
        "🎙️ DEPTH UPDATED:",
        depth
      );

      return audio._voiceNodes;
    }

    // =====================================
    // CREATE SOURCE
    // =====================================

    const source =
      ctx.createMediaElementSource(audio);

    const bassFilter =
      ctx.createBiquadFilter();

    bassFilter.type = "lowshelf";
    bassFilter.frequency.value = 175;
    bassFilter.gain.value = depth * 2;

    const bodyFilter =
      ctx.createBiquadFilter();

    bodyFilter.type = "peaking";
    bodyFilter.frequency.value = 150;
    bodyFilter.Q.value = 1;
    bodyFilter.gain.value = depth * 1;

    const lowMidFilter =
      ctx.createBiquadFilter();

    lowMidFilter.type = "peaking";
    lowMidFilter.frequency.value = 200;
    lowMidFilter.Q.value = 1;
    lowMidFilter.gain.value = depth * 0.4;

    const warmthFilter =
      ctx.createBiquadFilter();

    warmthFilter.type = "lowpass";
    warmthFilter.frequency.value =
      depth > 0
        ? 10000
        : 14000;

    const compressor =
      ctx.createDynamicsCompressor();

    compressor.threshold.value = -24;
    compressor.ratio.value =
      depth > 0
        ? 4
        : 2;

    const outputGain =
      ctx.createGain();

    outputGain.gain.value = 1;

    source.connect(bassFilter);
    bassFilter.connect(bodyFilter);
    bodyFilter.connect(lowMidFilter);
    lowMidFilter.connect(warmthFilter);
    warmthFilter.connect(compressor);
    compressor.connect(outputGain);
    outputGain.connect(ctx.destination);

    const nodes = {
      source,
      bassFilter,
      bodyFilter,
      lowMidFilter,
      warmthFilter,
      compressor,
      outputGain
    };

    audio._voiceNodes = nodes;

    bassFilterRef.current = bassFilter;

    console.log(
      "🎙️ DEPTH ENGINE CREATED:",
      depth
    );

    return nodes;

  } catch (error) {
    console.error(
      "❌ VOICE DEPTH ERROR:",
      error
    );

    return null;
  }
}

function resetNextBingoPreload() {

  nextBingoBallRef.current = null;

  nextBingoAudioReadyRef.current = false;
  nextBingoAudioPathRef.current = null;

  const audio = nextBingoAudioRef.current;

  if (audio) {

    try {
      audio.pause();
      audio.oncanplay = null;
      audio.onloadstart = null;
      audio.onerror = null;
      audio.removeAttribute("src");
      audio.load();
    } catch (e) {}

  }

  nextBingoAudioRef.current = null;

  console.log(
    "🧹 NEXT BINGO PRELOAD RESET"
  );
}


// ============================================================
// 💾 PERSISTENT AUDIO STORAGE
// Reuse downloaded WAV files from IndexedDB
// ============================================================

const audioBlobRequests = useRef(new Map()).current;

function validRecording(blob) {
  return blob instanceof Blob && blob.size > 0 &&
    /^(audio\/|application\/octet-stream)/i.test(blob.type);
}

async function getOrDownloadAudioBlob(path) {
  // Prevent duplicate downloads of the same recording
  if (audioBlobRequests.has(path)) {
    return audioBlobRequests.get(path);
  }

  const request = (async () => {
    // 1. Check browser storage first
    try {
      const savedAudio = await offlineDB.audioFiles.get(path);

      if (validRecording(savedAudio?.blob)) {
        console.log("💾 USING SAVED AUDIO:", path);
        return savedAudio.blob;
      }
    } catch (error) {
      console.warn("⚠️ AUDIO STORAGE READ FAILED:", error);
    }

    // 2. Download from the online server if not saved
    console.log("📥 DOWNLOADING NEW AUDIO:", path);

    const response = await fetch(path);

    if (!response.ok) {
      throw new Error(
        `Audio download failed: ${path} (${response.status})`
      );
    }

    const blob = await response.blob();

    if (!validRecording(blob)) {
      throw new Error(`Invalid audio response: ${path}`);
    }

    // 3. Save the WAV file for future games
    try {
      await offlineDB.audioFiles.put({
        path,
        blob,
        updated_at: Date.now(),
      });

      console.log(
        "✅ AUDIO SAVED PERMANENTLY IN BROWSER:",
        path,
        "Size:",
        blob.size
      );
    } catch (error) {
      console.warn(
        "⚠️ COULD NOT SAVE AUDIO — WILL PLAY FROM DOWNLOAD:",
        path,
        error
      );
    }

    return blob;
  })();

  audioBlobRequests.set(path, request);

  try {
    return await request;
  } finally {
    audioBlobRequests.delete(path);
  }
}


// Prevent duplicate preparation of the same recording
const bingoPreloadRequests = useRef(new Set()).current;
useEffect(() => () => {
  bingoPreloadRequests.clear();
  for (const audio of Object.values(preloadedVoicesCacheRef.current)) releaseRecording(audio);
  preloadedVoicesCacheRef.current = {};
}, []);

async function preloadNextBingoVoice(letter, number) {
  const path = numberPath(letter, number);
  const cache = preloadedVoicesCacheRef.current;
  if (cache[path] || bingoPreloadRequests.has(path)) return;
  bingoPreloadRequests.add(path);
  try {
    const blob = await getOrDownloadAudioBlob(path);
    if (cache !== preloadedVoicesCacheRef.current || pendingBingoCallRef.current?.path === path) return;
    const keys = Object.keys(cache);
    while (keys.length >= 3) {
      const key = keys.shift();
      releaseRecording(cache[key]);
      delete cache[key];
    }
    const audio = new Audio();
    cache[path] = audio;
    audio.onerror = () => {
      if (cache[path] !== audio) return;
      delete cache[path];
      releaseRecording(audio);
    };
    audio.preload = "auto";
    audio._bingoObjectUrl = URL.createObjectURL(blob);
    audio.src = audio._bingoObjectUrl;
    audio.load();
  } catch (error) {
    console.warn("Voice preload unavailable", path, error);
  } finally {
    bingoPreloadRequests.delete(path);
  }
}

// ============================================================
// 🎯 BINGO CALL PLAYBACK
// ============================================================
// ============================================================
// 🎯 BINGO CALL PLAYBACK (RESTORED & ENHANCED)
// ============================================================
// ============================================================
// 🎯 BINGO CALL PLAYBACK — GENERATION-SAFE VERSION
// Prevents obsolete audio generations from starting new draws.
// ============================================================

const cancelRecordingRef = useRef(null);

function numberPath(letter, number) {
  const mode = stateRef.current.game?.voiceMode;
  const folder = /^voice[2-6]$/.test(mode) ? mode : "oromo";
  return `/${folder}/${String(letter).trim().toLowerCase()}${number}.mp3`;
}

function releaseRecording(audio) {
  audio.onended = audio.onerror = audio.ontimeupdate = null;
  audio.oncanplaythrough = audio.onloadedmetadata = audio.ondurationchange = null;
  audio.pause();
  if (audio._bingoObjectUrl) {
    URL.revokeObjectURL(audio._bingoObjectUrl);
    audio._bingoObjectUrl = null;
  }
  audio.removeAttribute("src");
  audio.load();
}

// Only advancing media time resets the deadline. Repeated waiting, stalled
// and timeupdate events at the same position cannot keep a call alive.
function playAttempt(path, offset, cached) {
  return new Promise((resolve) => {
    const audio = cached || new Audio();
    activeAudioRef.current = audio;
    let timer;
    let position = offset;
    let settled = false;
    function finish(status) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (activeAudioRef.current === audio) activeAudioRef.current = null;
      if (cancelRecordingRef.current === cancel) cancelRecordingRef.current = null;
      releaseRecording(audio);
      resolve({status, position});
    }
    function cancel() { finish("cancelled"); }
    cancelRecordingRef.current = cancel;
    function arm() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (audio.ended) finish("ended");
        else if (audio.currentTime > position) progress();
        else finish("stalled");
      }, 4000);
    }
    function progress() {
      if (settled || audio.currentTime <= position) return;
      position = audio.currentTime;
      setAudioCurrentTime(position);
      arm();
    }
    function failed(error) {
      if (error?.name === "NotAllowedError") finish("blocked");
      else if (audio.error?.code === 4 || error?.name === "NotSupportedError") finish("unsupported");
      else finish("failed");
    }
    audio.onended = () => finish("ended");
    audio.onerror = failed;
    audio.ontimeupdate = progress;
    audio.ondurationchange = audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration)) setAudioDuration(audio.duration);
    };
    try {
      if (!cached) audio.src = path;
      audio.volume = Math.min(1, Math.max(0, Number(volumeRef.current ?? 1)));
      audio.playbackRate = Math.min(2, Math.max(0.5, Number(voiceSpeedRef.current) || 1));
      audio.defaultPlaybackRate = audio.playbackRate;
      if (offset) audio.currentTime = offset;
      setAudioCurrentTime(offset);
      setAudioDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      arm();
      Promise.resolve(audio.play()).catch(failed);
    } catch (error) {
      failed(error);
    }
  });
}

async function playRecordedBingoCall(letter, number, onComplete = () => {}, resumeTime = 0, resumePath) {
  if (stateRef.current.paused) return;
  const id = ++audioGenerationRef.current;
  cancelRecordingRef.current?.();
  const current = () => id === audioGenerationRef.current && !stateRef.current.paused;
  const path = resumePath || numberPath(letter, number);
  const fallback = "/oromo/" + path.split("/").pop();
  let offset = resumeTime;
  const sources = path === fallback ? [path] : [path, fallback];
  let status;
  for (const src of sources) {
    if (src !== path) offset = 0;
    pendingBingoCallRef.current = {letter, number, path: src, result: `${letter} ${number}`};
    const cached = preloadedVoicesCacheRef.current[src];
    delete preloadedVoicesCacheRef.current[src];
    if (cached && cached.readyState < 3) releaseRecording(cached);
    const ready = cached?.readyState >= 3 ? cached : null;
    const attempts = src === path ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const preload = attempt === 0 ? ready : null;
      const result = await playAttempt(src, offset, preload);
      if (!current() || result.status === "cancelled") return;
      status = result.status;
      if (status === "ended" || status === "blocked") break;
      console.warn("Announcement playback", status, src, result.position);
      if (status === "unsupported" && !preload) break;
      offset = result.position;
    }
    if (status === "ended" || status === "blocked") break;
  }
  if (!current()) return;
  pendingBingoCallRef.current = null;
  if (status === "blocked") {
    pausedAudioRef.current = {letter, number, time: 0};
    stateRef.current.paused = true;
    isDrawingBallRef.current = false;
    setPaused(true);
    alert("Browser blocked audio. Press Play to retry this number.");
    return;
  }
  if (status !== "ended") console.error("No playable recording for", letter, number);
  onComplete();
}



  // ==========================================================
  // 🎵 VERIFICATION AUDIO
  // ==========================================================
function playRecordedAudio(fileName, onComplete = () => {}) {
  const folder =
    stateRef.current.game?.voiceMode === "recorded-oromo"
      ? "oromo"
      : "amharic";

  const audioPath = `/${folder}/${fileName}.mp3`;

  console.log(
    "🎵 VERIFICATION AUDIO SYSTEM TRIGGERED:",
    audioPath
  );

  const verificationInstance = new Audio(audioPath);

  verificationInstance.preload = "auto";

  const calculatedVolume =
    (Number(volumeRef.current) || 0.7) * 1.2;

  verificationInstance.volume = Math.max(
    0,
    Math.min(1, calculatedVolume)
  );

  verificationInstance.playbackRate = Math.max(
    1,
    Math.min(
      2,
      (Number(voiceSpeedRef.current) || 1) * 1.15
    )
  );

  verificationInstance.onended = () => {
    try {
      verificationInstance.pause();
      verificationInstance.src = "";
    } catch {}

    console.log(
      "✅ VERIFICATION SOUND LIFE CYCLE TERMINATED CLEANLY:",
      audioPath
    );

    verificationInstance.onended = null;
    verificationInstance.onerror = null;

    onComplete();
  };

  verificationInstance.onerror = (error) => {
    try {
      verificationInstance.pause();
      verificationInstance.src = "";
    } catch {}

    console.error(
      "❌ VERIFICATION AUDIO CHANNEL FAILURE EXCEPTION:",
      audioPath,
      error
    );

    verificationInstance.onended = null;
    verificationInstance.onerror = null;

    onComplete();
  };

  const playPromise = verificationInstance.play();

  if (playPromise !== undefined) {
    playPromise
      .then(() => {
        console.log(
          "▶️ VERIFICATION AUDIO STREAM RESOLVED SUCCESSFULLY:",
          audioPath
        );
      })
      .catch((err) => {
        console.warn(
          "⚠️ VERIFICATION AUDIO INTERRUPTED:",
          err.message
        );

        onComplete();
      });
  }
}

  
 


function playShuffleSound(onFinished = () => {}) {
  console.log("🎵 INITIALIZING CAGE SHUFFLE AUDIO CHANNEL RESOURCE");

  const path = "/oromo/shuffle.mp3";

  let audio = null;
  let objectUrl = null;
  let finished = false;

  const finishOnce = () => {
    if (finished) return;
    finished = true;

    console.log("🧹 CAGE SHUFFLE TRACK FINISHED");

    if (shuffleAudioRef.current === audio) {
      shuffleAudioRef.current = null;
    }

    sessionStorage.removeItem("paused_shuffle_timestamp");

    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }

    try {
      onFinished();
    } catch (error) {
      console.error("❌ SHUFFLE COMPLETION ERROR:", error);
    }
  };

  (async () => {
    try {
      console.log("🧹 REMOVING OLD CACHED SHUFFLE AUDIO");

      await offlineDB.audioFiles.delete(path);

      console.log("📥 DOWNLOADING FRESH SHUFFLE MP3");

      const response = await fetch(
        `${path}?refresh=${Date.now()}`,
        { cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error(`Shuffle download failed: HTTP ${response.status}`);
      }

      const contentType = response.headers.get("content-type") || "";

      if (contentType.includes("text/html")) {
        throw new Error("Server returned HTML instead of MP3");
      }

      const buffer = await response.arrayBuffer();

      if (!buffer || buffer.byteLength === 0) {
        throw new Error("Downloaded shuffle audio is empty");
      }

      console.log("📦 SHUFFLE SIZE:", buffer.byteLength);
      console.log("📦 CONTENT TYPE:", contentType);

      const blob = new Blob([buffer], {
        type: "audio/mpeg"
      });

      await offlineDB.audioFiles.put({
        path,
        blob,
        updated_at: Date.now()
      });

      console.log("✅ FRESH SHUFFLE AUDIO SAVED");

      objectUrl = URL.createObjectURL(blob);

      audio = new Audio();
      audio.preload = "auto";
      audio.src = objectUrl;

      shuffleAudioRef.current = audio;

      audio.onended = () => {
        console.log("✅ SHUFFLE PLAYBACK COMPLETED");
        finishOnce();
      };

      audio.onerror = () => {
        console.error(
          "❌ SHUFFLE MEDIA ERROR:",
          audio.error?.code,
          audio.error?.message
        );

        finishOnce();
      };

      audio.load();

      await audio.play();

      console.log("▶️ SHUFFLE AUDIO PLAYING SUCCESSFULLY");

    } catch (error) {
      console.error("❌ SHUFFLE AUDIO LOADING FAILED:", error);

      // Do not silently pretend the shuffle finished.
      // Keep the error visible for diagnosis.
      if (shuffleAudioRef.current === audio) {
        shuffleAudioRef.current = null;
      }

      if (audio) {
        audio.pause();
        audio.src = "";
      }

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    }
  })();
}




   
function stopAllActiveAudio() {
  audioGenerationRef.current++;
  cancelRecordingRef.current?.();
  stopShuffle();

  if (audioTimeoutRef.current) {
    clearTimeout(audioTimeoutRef.current);
    audioTimeoutRef.current = null;
  }

  // STOP RECORDED OROMO AUDIO
  if (activeAudioRef.current) {
    activeAudioRef.current.onended = null;
    activeAudioRef.current.onerror = null;
    activeAudioRef.current.pause();
    activeAudioRef.current.currentTime = 0;
    activeAudioRef.current = null;
  }

  // STOP SHUFFLE AUDIO
  if (
    shuffleAudioRef.current &&
    typeof shuffleAudioRef.current.pause === "function"
  ) {
    shuffleAudioRef.current.onended = null;
    shuffleAudioRef.current.pause();
    shuffleAudioRef.current.currentTime = 0;
    shuffleAudioRef.current = null;
  }
}

 // --- Dynamic Arena Announcer Sequence ---
// --- Dynamic Arena Announcer Sequence ---
// --- Dynamic Arena Announcer Sequence ---
function speakBallSequence(
  letter,
  number,
  onSequenceFinished = () => {}
) {
  if (stateRef.current
.paused) {
    console.log("⏸️ SPEAK SEQUENCE BLOCKED — GAME PAUSED");
    return;
  }

  console.log(
    "🎙️ PLAYING AFFAN RECORDED OROMO:",
    letter,
    number
  );

  // ONLY AFFAN RECORDED OROMO
  playRecordedBingoCall(
    letter,
    number,
    onSequenceFinished
  );
}


function announceLetsGo(callback) {
  playRecordedAudio("letsgo", callback);
}

 

  const togglePlayPause = () => {
  stopShuffle();
  const actionId = ++playPauseActionRef.current;
  const isCurrentlyPaused = stateRef.current.paused;

  // ==========================================================
  // ⏸️ PAUSE ENGINE
  // ==========================================================
  if (!isCurrentlyPaused) {
    console.log("⏸️ PAUSE");

    stateRef.current.paused = true;
    setPaused(true);

    if (loopTimeoutRef.current !== null) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }

    if (audioFailsafeTimeoutRef.current !== null) {
      clearTimeout(audioFailsafeTimeoutRef.current);
      audioFailsafeTimeoutRef.current = null;
    }

    // Capture the precise millisecond marker if the shuffle track is running
    if (shuffleAudioRef.current) {
      try { 
        const currentShuffleTime = Number(shuffleAudioRef.current.currentTime) || 0;
        console.log("⏸️ PAUSING CAGE SHUFFLE BACKGROUND TRACK MID-RUN AT POSITION:", currentShuffleTime);
        
        sessionStorage.setItem("paused_shuffle_timestamp", String(currentShuffleTime));
        shuffleAudioRef.current.pause(); 
      } catch(e){}
    }

    const audio = activeAudioRef.current;
    if (audio && !audio.ended) {
      const currentTime = Number(audio.currentTime) || 0;
      console.log("⏸️ PAUSING ACTIVE ANNOUNCER VOICE ELEMENT:", audio.src, "AT POSITION:", currentTime);
      
      pausedAudioRef.current = {
        ...pendingBingoCallRef.current,
        time: currentTime,
      };
      audioGenerationRef.current++;
      cancelRecordingRef.current?.();
      
      isDrawingBallRef.current = false;
      return;
    }

    if (pendingBingoCallRef.current || isDrawingBallRef.current) {
      console.log("⏸️ DRAW ENGINE DISARMED MID-FLIGHT");
      audioGenerationRef.current++; 
      isDrawingBallRef.current = false;
      return;
    }
    return;
  }

  // ==========================================================
  // ▶️ PLAY / RESUME ENGINE (TRUE SEAMLESS RESUMPTION)
  // ==========================================================
  console.log("▶️ PLAY");

  stateRef.current.paused = false;
  setPaused(false);

 
  // True voice audio resume gating snapshot
  const pausedData = pausedAudioRef.current;
 if (pausedData && pausedData.letter && pausedData.number) {
    const resumeLetter = pausedData.letter;
    const resumeNumber = pausedData.number;
    const resumeTime = pausedData.time || 0;
    
    pausedAudioRef.current = null; 
    pendingBingoCallRef.current = null;

    if (actionId !== playPauseActionRef.current) return;

    if (resumeLetter && resumeNumber) {
      console.log(`🚀 TRUE RESUME: REPLAYING INTERRUPTED BALL ${resumeLetter} ${resumeNumber} FROM POSITION: ${resumeTime}s`);
      isDrawingBallRef.current = true;
      
      playRecordedBingoCall(resumeLetter, resumeNumber, () => {
        isDrawingBallRef.current = false;
        if (stateRef.current.paused) return;
        generateNumber();
      }, resumeTime, pausedData.path);
      return;
    }
  }

  if (isDrawingBallRef.current) {
    console.log("⏳ CALL GENERATION STILL IN PROGRESS");
    return;
  }

  console.log("🚀 ADVANCING ENGINE TIMELINE SAFELY");
  generateNumber();
};














useEffect(() => {
  const updatePhysics = () => {
    setCageBalls(prev => prev.map(ball => {
      let newX = ball.x + ball.dx * 3.2;
      let newY = ball.y + ball.dy * 3.2;
      let newDx = ball.dx;
      let newDy = ball.dy;

      const centerX = 50;
      const centerY = 50;
      const dist = Math.sqrt((newX - centerX) ** 2 + (newY - centerY) ** 2);

      if (dist > 38) {
        const angle = Math.atan2(newY - centerY, newX - centerX);
        newDx = -Math.cos(angle) * (1.5 + Math.random() * 1.5);
        newDy = -Math.sin(angle) * (1.5 + Math.random() * 1.5);
        newX = centerX + newDx * 12;
        newY = centerY + newDy * 12;
      }

      return { ...ball, x: newX, y: newY, dx: newDx, dy: newDy };
    }));
    animationRef.current = requestAnimationFrame(updatePhysics);
  };

  animationRef.current = requestAnimationFrame(updatePhysics);
  return () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
  };
},[paused]);


useEffect(() => {
  const handleOffline = () => {
    console.log("❌ OFFLINE");

    // 🔴 SHOW INTERNET LOST ALERT
    setIsInternetOffline(true);
    setShowInternetRestored(false);

    // 🔒 Remember that THIS GAME experienced an internet outage.
    const gameId =
      stateRef.current?.game?.game_id ||
      stateRef.current?.game?.id;

    if (gameId) {
      saveGameSetting(
        `game_offline_interrupted_${gameId}`,
        "true"
      );

      console.log(
        "🔒 LOCAL VERIFICATION LOCKED FOR GAME:",
        gameId
      );
    } else {
      console.warn(
        "⚠️ INTERNET LOST BUT NO ACTIVE GAME ID FOUND"
      );
    }

    // ⚠️ Do NOT pause React game state.
    console.log(
      "📴 INTERNET OFFLINE — KEEPING AUDIO PLAYBACK AVAILABLE"
    );

    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }

    isDrawingBallRef.current = false;
  };

  const handleOnline = () => {
    console.log("✅ INTERNET RESTORED");

    // 🟢 HIDE OFFLINE ALERT
    setIsInternetOffline(false);

    // 🟢 SHOW RESTORED MESSAGE
    setShowInternetRestored(true);

    const gameId =
      stateRef.current?.game?.game_id ||
      stateRef.current?.game?.id;

    if (gameId) {
      console.log(
        "🔒 LOCAL VERIFICATION REMAINS ACTIVE FOR GAME:",
        gameId,
        readGameSetting(
          `game_offline_interrupted_${gameId}`
        )
      );
    }

    // Hide restored message after 4 seconds
    setTimeout(() => {
      setShowInternetRestored(false);
    }, 4000);
  };

  window.addEventListener("offline", handleOffline);
  window.addEventListener("online", handleOnline);

  return () => {
    window.removeEventListener("offline", handleOffline);
    window.removeEventListener("online", handleOnline);
  };
}, []);


 
// ============================================================
// 🎵 PRELOAD THE EXACT RESERVED NEXT BINGO VOICE
// ============================================================


function getBingoLetter(number) {
  if (number <= 15) return "B";
  if (number <= 30) return "I";
  if (number <= 45) return "N";
  if (number <= 60) return "G";
  return "O";
}
// ==========================================================
// NETWORK RETRY HELPER (Runs silently on a background thread)
// ==========================================================
// ==========================================================
// NETWORK RETRY HELPER (Runs silently on a background thread)
// ==========================================================
// ==========================================================
// 📡 1. NETWORK RETRY HELPER (Runs silently in the background)
// ==========================================================
async function saveBallWithRetry(gameId, ball, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(`${API_URL}/games/${gameId}/call-number`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ball })
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return true; // Save succeeded
    } catch (err) {
      console.warn(`⚠️ Save Ball Retry ${i + 1}/${retries} failed:`, err.message);
      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
  }
  return false; // Failed all 3 attempts
}

// ==========================================================
// 🎱 2. AUTHORITATIVE GENERATOR ENGINE (Blazing 0s Instant Mode)
// ==========================================================
// Declare this variable outside the function or right above it in your file to track times
// ==========================================================
// 🔐 LOAD AUTHENTIC SOLD CARTELAS FROM DATABASE
// ==========================================================
async function loadAuthenticSoldCartelas(gameId) {
  try {
    if (!gameId) {
      console.error(
        "❌ CANNOT LOAD AUTHENTIC SOLD CARTELAS: MISSING GAME ID"
      );
      return [];
    }

    console.log(
      `%c🔐 LOADING AUTHENTIC SOLD CARTELAS FOR GAME ${gameId}`,
      "background:#002b36;color:#00ffff;font-weight:bold;padding:6px;"
    );

    const response = await fetch(
      `${API_URL}/games/${encodeURIComponent(gameId)}/sold-cartelas`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!data?.success) {
      throw new Error(
        data?.error || "Backend did not return success"
      );
    }

    const soldCartelas = Array.isArray(data.soldCartelas)
      ? data.soldCartelas
      : [];

    console.log(
      `%c✅ AUTHENTIC SOLD CARTELAS LOADED: ${soldCartelas.length}`,
      "background:#003300;color:#00ff66;font-weight:bold;padding:6px;"
    );

    if (soldCartelas.length === 0) {
      console.error(
        `%c❌ DATABASE RETURNED ZERO SOLD CARTELAS FOR GAME ${gameId}`,
        "background:#440000;color:#ff4444;font-weight:bold;padding:6px;"
      );

      return [];
    }

    console.table(
      soldCartelas.map((card) => ({
        id: card?.id,
        cartela_id: card?.cartela_id,
        serial: card?.serial,
        hasNumbers: !!card?.numbers,
        B: card?.numbers?.B?.join(",") || "",
        I: card?.numbers?.I?.join(",") || "",
        N: card?.numbers?.N?.join(",") || "",
        G: card?.numbers?.G?.join(",") || "",
        O: card?.numbers?.O?.join(",") || "",
      }))
    );

    return soldCartelas;

  } catch (error) {
    console.error(
      "❌ FAILED TO LOAD AUTHENTIC SOLD CARTELAS:",
      error
    );

    return [];
  }
}


async function generateNumber() {
  const generationStart = Date.now();
  const myGenerationId = generationCancelRef.current;

  const currentGameId =
    stateRef.current.game?.game_id ||
    stateRef.current.game?.id ||
    id;

  console.log(
    "🔥 GENERATE ENTERED",
    generationStart,
    "LOCK:",
    isDrawingBallRef.current,
    "CANCEL ID:",
    myGenerationId,
    "GAME:",
    currentGameId
  );

  // ============================================================
  // 1. DOUBLE-FIRE SPAM GUARD
  // ============================================================

  const elapsedSinceLastCall =
  generationStart - lastGenerationTimeRef.current;

if (elapsedSinceLastCall < 800) {
  if (
    !stateRef.current.paused &&
    !isDrawingBallRef.current &&
    loopTimeoutRef.current === null
  ) {
    const retryDelay = Math.max(
      1,
      800 - elapsedSinceLastCall
    );

    loopTimeoutRef.current = setTimeout(() => {
      loopTimeoutRef.current = null;

      if (
        stateRef.current.paused ||
        myGenerationId !== generationCancelRef.current
      ) {
        return;
      }

      generateNumber();
    }, retryDelay);
  }

  return;
}

  lastGenerationTimeRef.current =
    generationStart;

  // ============================================================
  // 2. TIMELINE SAFETY GUARDS
  // ============================================================

  if (
    stateRef.current.paused ||
    isDrawingBallRef.current ||
    loopTimeoutRef.current
  ) {
    return;
  }

  if (!currentGameId) {
    console.error(
      "❌ NO GAME ID AVAILABLE"
    );

    isDrawingBallRef.current = false;
    return;
  }

  isDrawingBallRef.current = true;

  // ============================================================
  // 3. GENERATION VALIDITY
  // ============================================================

  const generationStillValid = () => {
    return (
      myGenerationId ===
        generationCancelRef.current &&
      !stateRef.current.paused
    );
  };

  try {
    let result = "";
    let letter = "";
    let number = 0;
    let isFirstBallOfGame = false;

    // ============================================================
    // 4. CLEAN PRELOADED AUDIO CACHE
    // ============================================================

    if (
      nextBingoBallRef.current &&
      nextBingoAudioRef.current &&
      nextBingoAudioPathRef.current
    ) {
      const expectedPath =
        `/oromo/${String(
          nextBingoBallRef.current.letter
        )
          .trim()
          .toLowerCase()}${String(
          nextBingoBallRef.current.number
        )
          .trim()
          .toLowerCase()}.mp3`;

      if (
        nextBingoAudioPathRef.current ===
        expectedPath
      ) {
        nextBingoAudioRef.current =
          null;

        nextBingoAudioPathRef.current =
          null;

        nextBingoAudioReadyRef.current =
          false;
      }
    }

    pendingBingoCallRef.current =
      null;

    const calledCount =
      calledRef.current.length;

    // ============================================================
// 🔐 5. RESTORE OR CREATE AUTHENTIC PACING LOCK
//
// IMPORTANT:
// - NEW GAME  = create the pacing lock
// - REFRESH   = restore the existing pacing lock
// - NEVER     = create a new random cartela/sequence for
//               an existing game that already has called balls
// ============================================================



const pacingLock = await restoreOrder(currentGameId, calledRef.current, sequenceRef.current);
if (!generationStillValid() || calledRef.current.length !== calledCount) {
  if (myGenerationId === generationCancelRef.current) isDrawingBallRef.current = false;
  return;
}

// ============================================================
// ♻️ EXISTING PACING LOCK FOUND
// ============================================================

if (
  pacingLock &&
  Array.isArray(pacingLock.sequence) &&
  pacingLock.sequence.length === 75
) {

  sequenceRef.current = pacingLock;
  frontendAuthSequence = pacingLock.sequence.slice();

  console.log(
    `%c♻️ EXISTING PACING SYSTEM RESTORED — GAME ${currentGameId}`,
    "background:#003300;color:#00ff66;font-weight:bold;padding:8px;"
  );

  console.log(
    "♻️ CALLED BALLS:",
    calledCount
  );

  console.log(
    "♻️ NEXT DRAW INDEX:",
    calledCount + 1
  );

  console.log(
    "♻️ NEXT BALL:",
    frontendAuthSequence[calledCount]
  );

  // ----------------------------------------------------------
  // IMPORTANT:
  // This is NOT a new game.
  // Do not play initial shuffle again.
  // Do not start random board blinking again.
  // ----------------------------------------------------------

  if (calledCount > 0) {

    hasPlayedShuffleRef.current =
      true;

    try { sessionStorage.setItem("bingo_shuffle_played", "true"); }
    catch { console.warn("Shuffle setting unavailable"); }

    firstGamePlayRef.current =
      false;

    stopRandomBingoBlink();

    console.log(
      "♻️ INITIAL SHUFFLE SKIPPED"
    );

    console.log(
      "♻️ RANDOM BOARD BLINK SKIPPED"
    );
  }

}

// ============================================================
// 🆕 NEW GAME — CREATE PACING LOCK
// ============================================================

else if (calledCount === 0) {

  console.log(
    `%c🆕 NEW GAME PACING INITIALIZATION — GAME ${currentGameId}`,
    "background:#003300;color:#00ff66;font-weight:bold;padding:8px;"
  );

  const authenticSoldCartelas =
    await loadAuthenticSoldCartelas(
      currentGameId
    );

  // ----------------------------------------------------------
  // GENERATION MAY HAVE BEEN CANCELLED
  // ----------------------------------------------------------

  if (
    !generationStillValid()
  ) {

    console.warn(
      "🛑 GENERATION CANCELLED WHILE LOADING AUTHENTIC CARTELAS"
    );

    isDrawingBallRef.current =
      false;

    return;
  }

  // ----------------------------------------------------------
  // DATABASE CARTELAS REQUIRED
  // ----------------------------------------------------------

  if (
    !Array.isArray(
      authenticSoldCartelas
    ) ||
    authenticSoldCartelas.length === 0
  ) {

    console.error(
      `%c❌ NO AUTHENTIC SOLD CARTELAS RETURNED FOR GAME ${currentGameId}`,
      "background:#440000;color:#ff4444;font-weight:bold;padding:8px;"
    );

    frontendAuthSequence = [];

    isDrawingBallRef.current =
      false;

    return;
  }

  console.log(
    `%c🔐 DATABASE CARTELAS LOADED: ${authenticSoldCartelas.length}`,
    "background:#003300;color:#00ff66;font-weight:bold;padding:7px;"
  );

  // ----------------------------------------------------------
  // BUILD THE RANDOM PACING SYSTEM ONLY ONCE
  // ----------------------------------------------------------

  frontendAuthSequence =
    initializeFrontendPacedSequence(
      stateRef,
      authenticSoldCartelas
    );

  console.log(
    "🚀 AUTHENTIC FRONTEND 75-BALL SEQUENCE:",
    frontendAuthSequence
  );

  // ----------------------------------------------------------
  // STRICT VALIDATION
  // ----------------------------------------------------------

  if (
    !Array.isArray(
      frontendAuthSequence
    ) ||
    frontendAuthSequence.length !== 75
  ) {

    console.error(
      `%c❌ AUTHENTIC PACING SEQUENCE FAILED FOR GAME ${currentGameId}`,
      "background:#440000;color:#ff4444;font-weight:bold;padding:8px;"
    );

    frontendAuthSequence = [];

    isDrawingBallRef.current =
      false;

    return;
  }

  // ----------------------------------------------------------
  // 🔒 SAVE THE EXACT RANDOM RESULT
  // ----------------------------------------------------------

  const key = String(currentGameId);
  const order = frontendAuthSequence.slice();
  sequenceRef.current = {gameId:key, sequence:order};
  let saved;
  try {
    saved = await readGameOrder(key, order);
  } catch {
    console.warn("Order held in this tab only. Do not refresh during play.");
    saved = order;
  }
  if (!generationStillValid() || calledRef.current.length !== calledCount) {
    if (myGenerationId === generationCancelRef.current) isDrawingBallRef.current = false;
    return;
  }
  sequenceRef.current = await restoreOrder(key, [], {gameId:key, sequence:saved});
  frontendAuthSequence = sequenceRef.current.sequence.slice();

}

// ============================================================
// 🚨 EXISTING GAME WITHOUT PACING LOCK
// ============================================================

else {

  console.error(
    `%c❌ EXISTING GAME HAS ${calledCount} CALLED BALLS BUT NO PACING LOCK`,
    "background:#440000;color:#ffffff;font-weight:bold;padding:8px;"
  );

  console.error(
    "❌ REFUSING TO GENERATE A NEW RANDOM PACING SYSTEM."
  );

  console.error(
    "❌ REFRESH WILL NOT REPLACE THE EXISTING GAME SEQUENCE."
  );

  isDrawingBallRef.current =
    false;

  return;
}
    // ============================================================
    // 🎯 7. DRAW ONLY FROM AUTHENTIC PACED SEQUENCE
    // ============================================================

    if (
      !Array.isArray(
        frontendAuthSequence
      ) ||
      frontendAuthSequence.length !==
        75
    ) {
      console.error(
        "❌ AUTHENTIC PACING SEQUENCE IS NOT AVAILABLE."
      );

      console.error(
        "❌ RANDOM DRAW FALLBACK DISABLED."
      );

      isDrawingBallRef.current =
        false;

      return;
    }

    // ============================================================
    // 8. ALL 75 BALLS COMPLETED
    // ============================================================

    if (
      calledCount >= 75
    ) {
      console.log(
        "🎉 ALL BINGO NUMBERS CALLED"
      );

      isDrawingBallRef.current =
        false;

      return;
    }

    // ============================================================
    // 9. GET CURRENT AUTHENTIC PACED BALL
    // ============================================================

    result = String(
      frontendAuthSequence[
        calledCount
      ]
    ).trim();

    const parts =
      result.split(/\s+/);

    letter =
      String(
        parts[0]
      ).trim();

    number =
      Number(parts[1]);

    if (
      !letter ||
      !Number.isFinite(number) ||
      number < 1 ||
      number > 75
    ) {
      console.error(
        "❌ INVALID AUTHENTIC PACED BALL",
        {
          calledCount,
          result,
          letter,
          number
        }
      );

      isDrawingBallRef.current =
        false;

      return;
    }

    console.log(
      `🎯 CONTROL PACED DRAW INDEX ${
        calledCount + 1
      }/75 -> [${result}]`
    );

    // ============================================================
    // 10. FINAL GENERATION VALIDITY CHECK
    // ============================================================

    if (
      !generationStillValid()
    ) {
      isDrawingBallRef.current =
        false;

      return;
    }

    // ============================================================
    // 11. REMOVE NUMBER FROM REMAINING POOL
    // ============================================================

    remainingNumbersRef.current =
      (
        remainingNumbersRef.current ||
        []
      ).filter(
        (n) => n !== number
      );

    seenBallsRef.current.add(
      result
    );

    // ============================================================
    // 12. PRELOAD NEXT AUTHENTIC BALL
    // ============================================================

    nextBingoBallRef.current =
      null;

    const nextCallIndex =
      calledCount + 1;

    if (
      nextCallIndex < 75
    ) {
      const nextResultRaw =
        String(
          frontendAuthSequence[
            nextCallIndex
          ]
        ).trim();

      const nextParts =
        nextResultRaw.split(
          /\s+/
        );

      const nextLetter =
        String(
          nextParts[0]
        ).trim();

      const nextNumber =
        Number(
          nextParts[1]
        );

      if (
        nextLetter &&
        Number.isFinite(
          nextNumber
        )
      ) {
        nextBingoBallRef.current =
          {
            number:
              nextNumber,

            letter:
              nextLetter,

            result:
              nextResultRaw
          };

        preloadNextBingoVoice(
          nextLetter,
          nextNumber
        );
      }
    }

    // ============================================================
    // 13. UPDATE CALLED STATE
    // ============================================================

    const updatedCalled = [
      ...calledRef.current,
      result
    ];

    calledRef.current =
      updatedCalled;

    setCalled(
      updatedCalled
    );

    setCurrent(
      result
    );

    stateRef.current.called =
      updatedCalled;

    stateRef.current.current =
      result;

    // ============================================================
    // 14. SAVE BALL TO BACKEND
    // ============================================================

    saveBallWithRetry(
      currentGameId,
      result,
      3
    ).then(
      (saved) => {
        if (!saved) {
          console.error(
            "❌ BACKEND TRANSACTION TIMEOUT:",
            result
          );
        }
      }
    );

    // ============================================================
    // 15. SAVE OFFLINE BACKUP
    // ============================================================

    saveCalledBallOffline(
      currentGameId,
      number
    ).catch(
      () => {}
    );

    // ============================================================
    // 16. PLAY VOICE
    // ============================================================

    if (
      isFirstBallOfGame
    ) {
      console.log(
        "⏳ HOLDING FIRST BALL ANNOUNCEMENT VOICE FOR SHUFFLE MUSIC TO FINISH"
      );

      startupTimeoutRef.current =
        setTimeout(
          () => {
            executeBingoVoicePlayback(
              letter,
              number,
              result,
              myGenerationId,
              generationStillValid
            );
          },
          0
        );
    } else {
      executeBingoVoicePlayback(
        letter,
        number,
        result,
        myGenerationId,
        generationStillValid
      );
    }

  } catch (err) {
    console.error(
      "❌ GENERATE NUMBER ENGINE CONTAINER FAULT EXCEPTION:",
      err
    );

    isDrawingBallRef.current =
      false;
  }
}



function executeBingoVoicePlayback(letter, number, result, myGenerationId, generationCheckFn) {
  if (typeof generationCheckFn === 'function' && !generationCheckFn()) {
    isDrawingBallRef.current = false;
    return;
  }

  if (audioFailsafeTimeoutRef.current !== null) {
    clearTimeout(audioFailsafeTimeoutRef.current);
    audioFailsafeTimeoutRef.current = null;
  }


  playRecordedBingoCall(
    letter,
    number,
    () => {
      if (myGenerationId !== generationCancelRef.current) return;

      if (audioFailsafeTimeoutRef.current !== null) {
        clearTimeout(audioFailsafeTimeoutRef.current);
        audioFailsafeTimeoutRef.current = null;
      }

      isDrawingBallRef.current = false;

      // 🧹 CLEANUP STATE TIMELINES ON FINISH
      setAudioCurrentTime(0);
      setAudioDuration(0);

      if (stateRef.current.paused) return;

      const selectedSeconds = Number(callIntervalRef.current);
      const safeSeconds = Number.isFinite(selectedSeconds) ? selectedSeconds : 0;

      if (loopTimeoutRef.current !== null) return;

      if (safeSeconds === 0) {
        console.log("🚀 SPEED IS 0s: DRAWING NEXT BALL ABSOLUTE INSTANTLY");
        if (!stateRef.current.paused && myGenerationId === generationCancelRef.current) {
          generateNumber();
        }
        return;
      }

      const delayMs = safeSeconds * 1000;
      loopTimeoutRef.current = setTimeout(() => {
        loopTimeoutRef.current = null;
        if (stateRef.current.paused || myGenerationId !== generationCancelRef.current) return;
        generateNumber();
      }, delayMs);
    }
  );
}












// ==========================================================
// AUTHORITATIVE GENERATOR ENGINE (SANDBOXED INSTANT MODE)
// ==========================================================


const checkWinner = async () => {
  if (!cartelaId.trim()) {
    alert("Please enter a Cartela ID first.");
    return;
  }

  setWinnerMessage(`Checking ${cartelaId}...`);
  setVerificationStatus("CHECKING");

  try {
    const currentGame = stateRef.current.game;

    if (!currentGame) {
      alert("Game not loaded.");
      return;
    }

    const verifyGameId =
      currentGame?.game_id ||
      currentGame?.id;

    console.log(
      "🔥 VERIFY GAME OBJECT:",
      currentGame
    );

    console.log(
      "🔥 VERIFY GAME ID:",
      verifyGameId
    );

    if (!verifyGameId) {
      console.error(
        "❌ MISSING game_id/id:",
        currentGame
      );

      setWinnerMessage("Game ID missing");
      return;
    }


   
// =====================================================
// OFFLINE VERIFICATION
// =====================================================

if (
  !navigator.onLine ||
  readGameSetting(`game_offline_interrupted_${verifyGameId}`) === "true"
) {

  console.log("📴 OFFLINE CARTELA VERIFICATION:", cartelaId);

  const enteredCartelaId =
    String(cartelaId).trim();

  // ===================================================
  // 1. GET LOCAL GAME
  // ===================================================

  const localGame =
    await offlineDB.games.get(
      String(verifyGameId)
    );

  console.log(
    "💾 OFFLINE GAME:",
    localGame
  );

  // Use the currently loaded game first,
  // then local DB as fallback.
  const gameForVerification =
    localGame || currentGame;

  if (!gameForVerification) {

    console.error(
      "❌ OFFLINE GAME NOT FOUND:",
      verifyGameId
    );

    setWinnerMessage(
      "Game not found offline"
    );

    setVerificationStatus(
      "ERROR"
    );

    return;
  }

  // ===================================================
  // 2. WINNING PATTERN REQUIREMENT
  // SAME LOGIC AS BACKEND
  // ===================================================

  const rawWinningPatternCount =
    gameForVerification
      ?.winning_pattern_count ??
    gameForVerification
      ?.winningPatternCount;

  const isFullHouseRequired =
    String(
      rawWinningPatternCount
    ).toUpperCase() ===
    "FULL_HOUSE";

  const winningPatternCount =
    isFullHouseRequired
      ? null
      : Math.max(
          1,
          Number(
            rawWinningPatternCount
          ) || 1
        );

  console.log(
    "🔒 OFFLINE WINNING PATTERN REQUIREMENT:",
    winningPatternCount
  );

  console.log(
    "🔒 OFFLINE FULL HOUSE REQUIRED:",
    isFullHouseRequired
  );

  // ===================================================
  // 3. CHECK CARTELA WAS SOLD
  // SAME PURPOSE AS BACKEND
  // ===================================================

  const soldCartelas =
    gameForVerification?.soldCartelas ||
    [];

  console.log(
    "💾 LOCAL SOLD CARTELAS:",
    soldCartelas
  );

  const soldCartela =
    soldCartelas.find(
      (cartela) => {

        const localId =
          typeof cartela === "object"
            ? (
                cartela.cartelaId ??
                cartela.cartela_id ??
                cartela.id
              )
            : cartela;

        return (
          String(localId).trim() ===
          enteredCartelaId
        );
      }
    );

  // ===================================================
  // 4. NOT SOLD
  // ===================================================

  if (!soldCartela) {

    console.log(
      "❌ CARTELA WAS NOT SOLD IN THIS GAME"
    );

    setWinnerMessage(
      `ID ${enteredCartelaId} NOT SOLD!`
    );

    setVerificationStatus(
      "NOT_SOLD"
    );

    if (
      currentGame.voiceMode === "recorded" ||
      currentGame.voiceMode === "recorded-oromo"
    ) {

      playRecordedAudio("notsold");

    } else {

      stopAllActiveAudio();

      const speech =
        new SpeechSynthesisUtterance(
          `Cartela ${enteredCartelaId} not sold.`
        );

      speech.pitch = 0.65;
      speech.rate = 1.15;

      window.speechSynthesis.speak(
        speech
      );
    }

    return;
  }

  console.log(
    "✅ CARTELA IS SOLD OFFLINE:",
    soldCartela
  );

  // ===================================================
  // 5. LOAD CARTELA MATRIX
  // ===================================================

  let matrix =
    soldCartela.matrix;

  // If matrix is stored under another field,
  // support it without changing online behavior.
  if (
    typeof matrix === "string"
  ) {
    try {
      matrix =
        JSON.parse(matrix);
    } catch (e) {
      console.error(
        "❌ INVALID OFFLINE MATRIX:",
        e
      );
      matrix = null;
    }
  }

  // ===================================================
  // 6. FALLBACK: BUILD MATRIX FROM B/I/N/G/O
  // ===================================================

  if (
    !matrix &&
    soldCartela.numbers
  ) {

    let numbers =
      soldCartela.numbers;

    if (
      typeof numbers === "string"
    ) {
      try {
        numbers =
          JSON.parse(numbers);
      } catch (e) {
        console.error(
          "❌ INVALID OFFLINE NUMBERS:",
          e
        );
        numbers = null;
      }
    }

    if (
      numbers &&
      typeof numbers === "object"
    ) {

      const letters = [
        "B",
        "I",
        "N",
        "G",
        "O",
      ];

      matrix = [];

      for (
        let row = 0;
        row < 5;
        row++
      ) {

        const boardRow = [];

        for (
          let col = 0;
          col < 5;
          col++
        ) {

          const letter =
            letters[col];

          const value =
            numbers[letter]?.[row];

          if (
            row === 2 &&
            col === 2
          ) {

            boardRow.push(
              "FREE"
            );

          } else {

            boardRow.push(
              `${letter} ${value}`
            );
          }
        }

        matrix.push(
          boardRow
        );
      }
    }
  }

  if (!matrix) {

    console.error(
      "❌ OFFLINE CARTELA MATRIX NOT FOUND:",
      soldCartela
    );

    setWinnerMessage(
      "Cartela data error"
    );

    setVerificationStatus(
      "ERROR"
    );

    return;
  }

  console.log(
    "🎫 OFFLINE CARTELA MATRIX:",
    matrix
  );

  // ===================================================
  // 7. LOAD CALLED BALLS
  // SAME LOGIC AS BACKEND
  // ===================================================

  const localBalls =
    await offlineDB.calledBalls
      .where("game_id")
      .equals(
        String(verifyGameId)
      )
      .sortBy("called_at");

  console.log(
    "🎱 OFFLINE CALLED BALLS:",
    localBalls
  );

  // ===================================================
  // 8. BUILD CALLED NUMBER SET
  // ===================================================

  const calledSet =
    new Set();

  for (
    const ball of localBalls
  ) {

    const rawBall =
      typeof ball === "object"
        ? ball.number
        : ball;

    const number =
      parseInt(
        String(rawBall)
          .trim()
          .split(/\s+/)
          .pop(),
        10
      );

    if (
      !Number.isNaN(number)
    ) {
      calledSet.add(number);
    }
  }

  console.log(
    "🎱 OFFLINE CALLED NUMBERS:",
    Array.from(calledSet)
  );

  // ===================================================
  // 9. SAME MARKED() FUNCTION AS BACKEND
  // ===================================================

  function marked(cell) {

    if (
      cell === "FREE"
    ) {
      return true;
    }

    const cellNumber =
      parseInt(
        String(cell)
          .trim()
          .split(/\s+/)
          .pop(),
        10
      );

    if (
      Number.isNaN(cellNumber)
    ) {
      return false;
    }

    const result =
      calledSet.has(
        cellNumber
      );

    console.log(
      `OFFLINE MARK CHECK | ${cell} | number=${cellNumber} | marked=${result}`
    );

    return result;
  }

  // ===================================================
  // 10. CHECKED MATRIX FOR DISPLAY
  // ===================================================

  const checkedMatrix =
    matrix.map(
      (row) =>
        row.map(
          (cell) => {

            const value =
              typeof cell === "object"
                ? cell.number
                : cell;

            const number =
              Number(value);

            return {
              value: cell,
              number,
              marked:
                cell === "FREE" ||
                String(value)
                  .toUpperCase() ===
                  "FREE" ||
                number === 0 ||
                calledSet.has(
                  number
                ),
            };
          }
        )
    );

  console.log(
    "🎫 OFFLINE CHECKED MATRIX:",
    checkedMatrix
  );

  // ===================================================
  // 11. SHOW CARTELA
  // SAME STRUCTURE AS ONLINE
  // ===================================================

  setCheckedCartela({

    id:
      soldCartela.cartelaId ??
      soldCartela.cartela_id ??
      soldCartela.id,

    cartelaId:
      soldCartela.cartelaId ??
      soldCartela.cartela_id ??
      soldCartela.id,

    matrix:
      matrix,
  });

  // ===================================================
  // 12. WINNING PATTERNS
  // SAME LOGIC AS BACKEND
  // ===================================================

  const winningPatterns = [];

  // ===================================================
  // HORIZONTAL LINES
  // ===================================================

  let horizontalCount = 0;

  for (
    let row = 0;
    row < 5;
    row++
  ) {

    let complete = true;

    for (
      let col = 0;
      col < 5;
      col++
    ) {

      if (
        !marked(
          matrix[row][col]
        )
      ) {

        complete = false;
        break;
      }
    }

    if (complete) {

      horizontalCount++;

      const patternCells = [];

      for (
        let col = 0;
        col < 5;
        col++
      ) {

        patternCells.push(
          `${row}-${col}`
        );
      }

      winningPatterns.push(
        patternCells
      );
    }
  }

  const horizontalWinner =
    horizontalCount > 0;

  // ===================================================
  // VERTICAL LINES
  // ===================================================

  let verticalCount = 0;

  for (
    let col = 0;
    col < 5;
    col++
  ) {

    let complete = true;

    for (
      let row = 0;
      row < 5;
      row++
    ) {

      if (
        !marked(
          matrix[row][col]
        )
      ) {

        complete = false;
        break;
      }
    }

    if (complete) {

      verticalCount++;

      const patternCells = [];

      for (
        let row = 0;
        row < 5;
        row++
      ) {

        patternCells.push(
          `${row}-${col}`
        );
      }

      winningPatterns.push(
        patternCells
      );
    }
  }

  const verticalWinner =
    verticalCount > 0;

  // ===================================================
  // DIAGONALS
  // ===================================================

  let diag1Winner = true;

  for (
    let i = 0;
    i < 5;
    i++
  ) {

    if (
      !marked(
        matrix[i][i]
      )
    ) {

      diag1Winner = false;
      break;
    }
  }

  let diag2Winner = true;

  for (
    let i = 0;
    i < 5;
    i++
  ) {

    if (
      !marked(
        matrix[i][4 - i]
      )
    ) {

      diag2Winner = false;
      break;
    }
  }

  let diagonalCount = 0;

  if (diag1Winner) {

    diagonalCount++;

    const patternCells = [];

    for (
      let i = 0;
      i < 5;
      i++
    ) {

      patternCells.push(
        `${i}-${i}`
      );
    }

    winningPatterns.push(
      patternCells
    );
  }

  if (diag2Winner) {

    diagonalCount++;

    const patternCells = [];

    for (
      let i = 0;
      i < 5;
      i++
    ) {

      patternCells.push(
        `${i}-${4 - i}`
      );
    }

    winningPatterns.push(
      patternCells
    );
  }

  const diagonalWinner =
    diagonalCount > 0;

  // ===================================================
  // FOUR CORNERS
  // ===================================================

  const fourCornersWinner =
    marked(matrix[0][0]) &&
    marked(matrix[0][4]) &&
    marked(matrix[4][0]) &&
    marked(matrix[4][4]);

  if (
    fourCornersWinner
  ) {

    winningPatterns.push([
      "0-0",
      "0-4",
      "4-0",
      "4-4",
    ]);
  }

  // ===================================================
  // FOUR CORNERS NEAR STAR
  // ===================================================

  const fourCornersNearStarWinner =
    marked(matrix[1][1]) &&
    marked(matrix[1][3]) &&
    marked(matrix[3][1]) &&
    marked(matrix[3][3]);

  if (
    fourCornersNearStarWinner
  ) {

    winningPatterns.push([
      "1-1",
      "1-3",
      "3-1",
      "3-3",
    ]);
  }

  // ===================================================
  // FULL HOUSE
  // ===================================================

  let fullHouseWinner = true;

  for (
    let row = 0;
    row < 5;
    row++
  ) {

    for (
      let col = 0;
      col < 5;
      col++
    ) {

      if (
        !marked(
          matrix[row][col]
        )
      ) {

        fullHouseWinner = false;
        break;
      }
    }

    if (
      !fullHouseWinner
    ) {
      break;
    }
  }

  if (
    fullHouseWinner
  ) {

    const patternCells = [];

    for (
      let row = 0;
      row < 5;
      row++
    ) {

      for (
        let col = 0;
        col < 5;
        col++
      ) {

        patternCells.push(
          `${row}-${col}`
        );
      }
    }

    winningPatterns.push(
      patternCells
    );
  }

  // ===================================================
  // 13. COUNT COMPLETED PATTERNS
  // ===================================================

  const completedWinningPatterns =
    winningPatterns.length;

  // ===================================================
  // 14. FINAL WINNER
  // SAME LOGIC AS BACKEND
  // ===================================================

  const isWinner =
    isFullHouseRequired
      ? fullHouseWinner
      : completedWinningPatterns >=
        winningPatternCount;

  // ===================================================
  // 15. ONLY REQUIRED PATTERNS BECOME RED
  // SAME LOGIC AS BACKEND
  // ===================================================

  const winningCells =
    isFullHouseRequired
      ? winningPatterns
          .flat()
      : winningPatterns
          .slice(
            0,
            winningPatternCount
          )
          .flat();

  console.log(
    "================================="
  );

  console.log(
    "📴 OFFLINE BINGO VERIFICATION RESULT"
  );

  console.log(
    "Cartela:",
    enteredCartelaId
  );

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

  console.log(
    "WINNING CELLS:",
    winningCells
  );

  console.log(
    "================================="
  );

  // ===================================================
  // 16. SAVE WINNING CELLS
  // ===================================================

  setWinningCells(
    winningCells
  );

  // ===================================================
  // 17. OFFLINE WINNER
  // SAME RESULT FLOW AS ONLINE
  // ===================================================

  if (isWinner) {

    let patternName =
      "🎉 LINE BINGO!";

    if (
      isFullHouseRequired ||
      fullHouseWinner
    ) {

      patternName =
        "🎉 FULL HOUSE!";

    } else if (
      fourCornersWinner
    ) {

      patternName =
        "⭐ FOUR CORNERS!";

    } else if (
      fourCornersNearStarWinner
    ) {

      patternName =
        "⭐ FOUR CORNERS NEAR STAR!";

    }

    setWinnerMessage(
      patternName
    );

    setVerificationStatus(
      "WINNER"
    );

    if (
      currentGame.voiceMode === "recorded" ||
      currentGame.voiceMode === "recorded-oromo"
    ) {

      playRecordedAudio("winner");

    } else {

      stopAllActiveAudio();

      const speech =
        new SpeechSynthesisUtterance(
          `Bingo! Cartela ${enteredCartelaId} is a winner!`
        );

      speech.pitch = 0.6;
      speech.rate = 1.2;

      window.speechSynthesis.speak(
        speech
      );
    }

    return;
  }

  // ===================================================
  // 18. OFFLINE NOT WINNER
  // ===================================================

  setWinnerMessage(
    "❌ No Bingo"
  );

  setVerificationStatus(
    "NOT_WINNER"
  );

  if (
    currentGame.voiceMode === "recorded" ||
    currentGame.voiceMode === "recorded-oromo"
  ) {

    const folder =
      currentGame.voiceMode ===
      "recorded-oromo"
        ? "oromo"
        : "amharic";

    playRecordedAudio("notwinner");

  } else {

    stopAllActiveAudio();

    const speech =
      new SpeechSynthesisUtterance(
        `Cartela ${enteredCartelaId} is not a winner yet.`
      );

    speech.pitch = 0.65;
    speech.rate = 1.15;

    window.speechSynthesis.speak(
      speech
    );
  }

  return;
}

    // =====================================================
    // ONLINE VERIFICATION
    // =====================================================

    const response = await fetch(
      `${API_URL}/games/${verifyGameId}/verify-cartela`,
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/json",
        },
        body: JSON.stringify({
          cartelaId:
            cartelaId.trim(),
        }),
      }
    );

    const verificationData =
      await response.json();

    // -----------------------------------------------------
    // NOT SOLD
    // -----------------------------------------------------

    if (!verificationData.sold) {

      setWinnerMessage(
        `ID ${cartelaId} NOT SOLD!`
      );

      setVerificationStatus(
        "NOT_SOLD"
      );

     // 🎙️ PLAY THE CASHIER'S SELECTED VOICE
playRecordedAudio("notsold");

      return;
    }

    // -----------------------------------------------------
    // ONLINE SOLD CARTELA
    // -----------------------------------------------------

    setCheckedCartela(
      verificationData.cartela
    );

    setWinningCells(
      verificationData.winningCells ||
        []
    );

    // -----------------------------------------------------
    // ONLINE WINNER
    // -----------------------------------------------------

    if (verificationData.isWinner) {

      let patternName =
        "🎉 LINE BINGO!";

      if (
        verificationData.isFullHouse
      ) {

        patternName =
          "🎉 FULL HOUSE!";

      } else if (
        verificationData.isFourCorners
      ) {

        patternName =
          "⭐ FOUR CORNERS!";
      }

      setWinnerMessage(
        patternName
      );

      setVerificationStatus(
        "WINNER"
      );

    // 🎙️ PLAY THE CASHIER'S SELECTED VOICE
playRecordedAudio("winner");

    } else {

      // ---------------------------------------------------
      // ONLINE NOT WINNER
      // ---------------------------------------------------

      setWinnerMessage(
        "❌ No Bingo"
      );

      setVerificationStatus(
        "NOT_WINNER"
      );

     // 🎙️ PLAY THE CASHIER'S SELECTED VOICE
playRecordedAudio("notwinner");
    }

  } catch (err) {

    console.error(
      "Verification Error:",
      err
    );

    setWinnerMessage(
      "Verification error"
    );

    setVerificationStatus(
      "ERROR"
    );
  }
};

const closeVerificationBoard = () => {
  setCheckedCartela(null);
  setVerificationStatus("");
  setWinnerMessage("");
  setCartelaId("");
};

  async function reset() {
    stopAllActiveAudio();
    if (loopTimeoutRef.current) clearTimeout(loopTimeoutRef.current);
    setCurrent("");
    setCalled([]);
    setWinnerMessage("");
    setCheckedCartela(null);
    setVerificationStatus("");
    remainingNumbersRef.current = Array.from({ length: 75 }, (_, i) => i + 1);
    setPaused(true);
    setCartelaId("");
    hasAnnouncedLetsGo.current = false;

    try {
      await fetch(`https://bingo-backend-ccn6.onrender.com/api/games/${game.id}/reset`, { method: "POST" });
    } catch (err) {
      console.error("Error resetting game state on server:", err);
    }
  }

  const getRowNumbers = (letter) => {
    const ranges = { B: [1, 15], I: [16, 30], N: [31, 45], G: [46, 60], O: [61, 75] };
    const [start, end] = ranges[letter];
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  };

  const isNumberCalled = (letter, num) => {
    return called.includes(`${letter} ${num}`);
  };

  const incomingHistoryBalls = called.length > 1 ? [...called].reverse().slice(1, 6) : [];
  // ============================================
  // AUTO CALL NUMBER API
  // ============================================
 

  
  // Auto-call every 6 seconds when NOT paused


 return (
 
 <div className="bingo-wrapper bgv-wrapper">
  <BingoGameView
    called={called}
    current={current}
    paused={paused}
    blinkingNumber={blinkingNumber}
    patternCells={displayedWinningPatterns}
    prize={game?.netIncome ?? game?.prize ?? 0}
    cardId={cartelaId}
    onCardIdChange={setCartelaId}
    callInterval={callInterval}
    intervalRemaining={callIntervalTimeLeft}
    audioDuration={audioDuration}
    audioCurrentTime={audioCurrentTime}
    isOffline={isInternetOffline}
    networkStatus={networkStatus}
    showRestored={showInternetRestored}
    onCheck={checkWinner}
    onTogglePlay={togglePlayPause}
   
onShuffle={startShuffle}
isShuffling={isShuffling}
    cardsOpen={showSoldCartelas}
settingsOpen={showGameControls}

onShowCards={() => {
  setShowSoldCartelas(open => !open);
  setShowGameControls(false);
}}

onShowSettings={() => {
  setShowGameControls(open => !open);
  setShowSoldCartelas(false);
}}
    onBack={() => {
      stateRef.current.paused = true;
      setPaused(true);
      generationCancelRef.current += 1;
      audioGenerationRef.current += 1;

      for (const timer of [
        loopTimeoutRef,
        startupTimeoutRef,
        audioFailsafeTimeoutRef,
      ]) {
        if (timer.current !== null) {
          clearTimeout(timer.current);
          timer.current = null;
        }
      }

      stopRandomBingoBlink();
      stopAllActiveAudio();
      isDrawingBallRef.current = false;
      navigate(-1);
    }}
    onEndGame={() => {
      if (!window.confirm(
        "Stop calling and return to the cashier?"
      )) {
        return;
      }

      stateRef.current.paused = true;
      setPaused(true);
      generationCancelRef.current += 1;
      audioGenerationRef.current += 1;

      for (const timer of [
        loopTimeoutRef,
        startupTimeoutRef,
        audioFailsafeTimeoutRef,
      ]) {
        if (timer.current !== null) {
          clearTimeout(timer.current);
          timer.current = null;
        }
      }

      stopRandomBingoBlink();
      stopAllActiveAudio();
      isDrawingBallRef.current = false;
      navigate(-1);
    }}
  />

  {showSoldCartelas && (
    <button
      type="button"
      className="bgv-dialog-close"
      onClick={() => setShowSoldCartelas(false)}
      aria-label="Close sold cards"
    >
      ×
    </button>
  )}

  {showGameControls && (
    <button
      type="button"
      className="bgv-dialog-close"
      onClick={() => setShowGameControls(false)}
      aria-label="Close settings"
    >
      ×
    </button>
  )}

 

    {/* SMALL BACK BUTTON */}
    <button
      type="button"
      onClick={() => {
        // Stop the current game
        setPaused(true);

        // Stop any scheduled next-number timer
        if (loopTimeoutRef.current) {
          clearTimeout(loopTimeoutRef.current);
          loopTimeoutRef.current = null;
        }

        // Stop active audio
        if (activeAudioRef.current) {
          activeAudioRef.current.pause();
          activeAudioRef.current.currentTime = 0;
          activeAudioRef.current = null;
        }

        // Release drawing lock
        isDrawingBallRef.current = false;

        // Return to Cashier
        navigate(-1);
      }}
      style={{
        position: "absolute",
        top: "6px",
        left: "6px",
        zIndex: 9999,

        width: "70px",
        height: "70px",

        borderRadius: "50%",
        border: "1px solid rgba(255,255,255,0.25)",

        background: "rgba(236, 9, 9, 0.85)",
        color: "#ffffff",

        display: "flex",
        alignItems: "center",
        justifyContent: "center",

        fontSize: "67px",
        fontWeight: "bold",

        cursor: "pointer",

        padding: 0,
        lineHeight: 1,

        boxShadow: "0 2px 8px rgba(0,0,0,0.4)"
      }}
      title="Back to Cashier"
    >
      ←
    </button>
 {/* INTERNET OFFLINE ALERT */}
    {isInternetOffline && (
      <div className="internet-status-alert offline">
        <strong>⚠️ NO INTERNET CONNECTION</strong>
        <span>Game is running offline</span>
      </div>
    )}

    {/* INTERNET RESTORED ALERT */}
    {showInternetRestored && !isInternetOffline && (
      <div className="internet-status-alert restored">
        <strong>✅ INTERNET CONNECTION RESTORED</strong>
      </div>
    )}

    {networkStatus === "unstable" && (
  <div className="internet-status-alert unstable">
    <strong>⚠️ UNSTABLE NETWORK</strong>
    <span>Internet is slow..</span>
  </div>
)}

    <div 
      className="bingo-container"
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "stretch",
        margin: 0,
        padding: 0
      }}



    >

 {/* =======================================================
    1. MASTER BINGO GRID (STAYS UP TOP FULL WIDTH)
    ======================================================= */}
{/* =======================================================
    1. MASTER LAYOUT CONTAINER (BOARD + SIDEBAR ROW)
    ======================================================= */}
<div 
  style={{ 
    display: "flex", 
    alignItems: "flex-start",     /* Aligns the top edge of the board with the top edge of the widgets */
    justifyContent: "center",     /* Centers the whole layout on the screen */
    gap: "20px",                  /* Horizontal distance between the board and the sidebar */
    margin: "0 auto", 
    width: "max-content",
    padding: "10px"
  }}
>
 <div 
  style={{ 
    display: "flex", 
    flexDirection: "column", 
    alignItems: "stretch", 
    width: "100%", 
  }} 
>
  {/* ---------------------------------------------------
      A: MASTER BINGO GRID (LEFT SIDE)
      --------------------------------------------------- */}
  {/* ============================================================
    LEFT SIDE — BINGO BOARD + CALLING HISTORY
    ============================================================ */}

<div
  style={{
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    flexShrink: 0,
    width: "max-content",
  }}
>

 {/* ================= BINGO BOARD ================= */}

<section
  className="board-section"
  style={{
    margin: "0 0 50px 0",
    padding: 0,
  }}
>
 <div className="bingo-board">
    {['B', 'I', 'N', 'G', 'O'].map((letter) => (
      <div key={letter} className="board-row">

        <div className={`letter-header ${letter.toLowerCase()}`}>
          {letter}
        </div>

        <div className="row-numbers">
          {getRowNumbers(letter).map((num) => {
            const active = isNumberCalled(letter, num);

            const activeClass = active
              ? `active-${letter.toLowerCase()}`
              : '';

            // 🎰 RANDOM ROLLING NUMBER
            const isBlinking = blinkingNumber === num;

            return (
              <div
                key={num}
                className={`number-cell ${activeClass} ${
                  isBlinking ? "random-blink-number" : ""
                }`}
              >
                {num}
              </div>
            );
          })}
        </div>

      </div>
    ))}
  </div>
</section>
 {/* ============================================================ 
    3. CALLED BALL HISTORY + LARGE CURRENT BALL 
    ============================================================ */} 
 <div 
  className="called-section" 
  style={{ 
   
 
    background: "rgb(0, 0, 0)", 
  width: "100%", 
    height: "380px", 
    margin: "0", 
    padding: "8px 10px", 
    boxSizing: "border-box", 
    borderRadius: "0 0 10px 10px", 
 
    display: "flex", 
    alignItems: "center", 
 
    gap: "100px", 
 
    overflow: "hidden", 
  }} 
> 

 
  {/* ============================================================ 
      LEFT — LARGE CURRENT BALL 
      ============================================================ */} 
 
  <div 
    style={{ 
      width: "390px", 
      minWidth: "370px", 
      height: "0px", 
 
      display: "flex", 
      flexDirection: "column", 
 
      alignItems: "center", 
      justifyContent: "center", 
 
      boxSizing: "border-box", 
 
      border: "2px solid rgba(244, 237, 240, 0.8)", 
 
      borderRadius: "12px", 
 
      background: 
        "linear-gradient(145deg, rgba(255,90,165,0.10), rgba(0,0,0,0.55))", 
 
      boxShadow: 
        "0 0 15px rgba(255,90,165,0.25)", 
 
      flexShrink: 0, 
    }} 
  > 
 
    {/* CURRENT BALL TITLE */} 
 
    
 
    {/* ======================================================== 
        LARGE CURRENT BALL 
        ======================================================== */} 
 
    <div 
      style={{ 
        width: "350px", 
        height: "350px", 
 
        borderRadius: "70%", 
 
        display: "flex", 
 
        alignItems: "center", 
        justifyContent: "center", 
 
        background: 
          "radial-gradient(circle at 35% 30%, #ffffff 0%, #f4f5f7 48%, #cfd4dc 100%)", 
 
        border: 
          "5px solid #f5e9ee", 
 
        boxShadow: 
          ` 
          0 0 10px rgba(255,90,165,0.9), 
          0 0 25px rgba(255,90,165,0.55), 
          inset 0 2px 5px rgba(255,255,255,0.95), 
          inset 0 -6px 8px rgba(0,0,0,0.2), 
          0 4px 10px rgba(0,0,0,0.55) 
          `, 
 
        flexShrink: 0, 
 
        transform: current 
          ? "scale(1.08)" 
          : "scale(1)", 
 
        transition: 
          "transform 0.25s ease, box-shadow 0.25s ease", 
      }} 
    > 
 
      {current ? ( 
 
        <div 
          style={{ 
            display: "flex", 
            flexDirection: "column", 
 
            alignItems: "center", 
            justifyContent: "center", 
 
            lineHeight: "1", 
 
            color: "#000000", 
 
            fontWeight: "900", 
          }} 
        > 
 
          {/* CURRENT LETTER */} 
 
          <span 
            style={{ 
              fontSize: "90px", 
              fontWeight: "900", 
 
              lineHeight: "1", 
 
              marginBottom: "4px", 
            }} 
          > 
            {current.split(" ")[0]} 
          </span> 
 
 
          {/* CURRENT NUMBER */} 
 
          <span 
            style={{ 
              fontSize: "200px", 
              fontWeight: "900", 
 
              lineHeight: "0.9", 
            }} 
          > 
            {current.split(" ")[1]} 
          </span> 
 
        </div> 
 
      ) : ( 
 
        <span 
          style={{ 
            fontSize: "18px", 
 
            letterSpacing: "0.5px", 
 
            color: "#000000", 
 
            fontWeight: "bold", 
          }} 
        > 
          {t.ready} 
        </span> 
 
      )} 
 
    </div> 
 
 
    {/* STATUS DOTS */} 
 
    <div 
      style={{ 
        marginTop: "5px", 
 
        gap: "3px", 
 
        display: "flex", 
      }} 
    > 
 
      <div 
        style={{ 
          width: "4px", 
          height: "4px", 
 
          borderRadius: "50%", 
 
          background: 
            !paused 
              ? "#00ff66" 
              : "#8c9cb3", 
        }} 
      /> 
 
      <div 
        style={{ 
          width: "4px", 
          height: "4px", 
 
          borderRadius: "50%", 
 
          background: 
            !paused 
              ? "#00ff66" 
              : "#8c9cb3", 
        }} 
      /> 
 
    </div> 
</div> 
 
 
 
  {/* ============================================================ 
      MIDDLE — CALLING HISTORY 
      ============================================================ */} 
 
  <div 
    style={{ 
      flex: "1", 
 
      minWidth: "0", 
 
      display: "flex", 
      flexDirection: "column", 
 
      justifyContent: "center", 
 
      overflow: "hidden", 
    }} 
  > 
  {/* CALLING HISTORY TITLE + COUNT */} 
 
    <div 
      style={{ 
        display: "flex", 
 
        alignItems: "center", 
 
        gap: "10px", 
 
        marginBottom: "5px", 
 
        color: "#8c9cb3", 
 
        fontWeight: "bold", 
      }} 
    > 
 
      <span 
        style={{ 
          fontSize: "20px", 
 
          color: "#00f0ff", 
 
          fontWeight: "900", 
 
          letterSpacing: "1px", 
        }} 
      > 
        
      </span> 
 
 
      <span 
        style={{ 
          fontSize: "12px", 
 
          color: "#070707", 
 
          fontWeight: "900", 
        }} 
      > 
        {called.length}
      </span> 
 
    </div> 
 
 
   
    {/* ======================================================== 
        HISTORY BALLS 
        ======================================================== */} 
 
    <div 
      style={{ 
        display: "flex", 
 
        justifyContent: "flex-start", 
 
        alignItems: "center", 
 
        gap: "8px", 
 
        minHeight: "115px", 
 
        width: "100%", 
 
        overflow: "hidden", 
      }} 
    > 
 
      {incomingHistoryBalls.length > 0 ? ( 
 
        incomingHistoryBalls.map((ballStr, idx) => { 
 
          const parts = 
            String(ballStr) 
              .trim() 
              .split(/\s+/); 
 
          const letter = parts[0]; 
 
          const num = parts[1]; 
 
 
          /* ================================================== 
             BINGO BALL COLORS 
             ================================================== */ 
 
          const ballColors = { 
 
            B: { 
              border: "#35a9ff", 
              glow: "rgba(53,169,255,0.55)", 
            }, 
 
            I: { 
              border: "#f2d35c", 
              glow: "rgba(242,211,92,0.55)", 
            }, 
 
            N: { 
              border: "#35a9ff", 
              glow: "rgba(53,169,255,0.55)", 
            }, 
 
            G: { 
              border: "#35d68a", 
              glow: "rgba(53,214,138,0.55)", 
            }, 
 
            O: { 
              border: "#ff6b6b", 
              glow: "rgba(255,107,107,0.55)", 
            }, 
 
          }; 
 
 
          const ball = 
            ballColors[letter] || { 
 
              border: "#ffffff", 
 
              glow: 
                "rgba(255,255,255,0.4)", 
 
            }; 
 
 
          return ( 
 
            <div 
              key={`${ballStr}-${idx}`} 
              style={{ 
                width: "342px", 
                height: "342px", 
 
                minWidth: "105px", 
 
                borderRadius: "50%", 
 
                border: 
                  `4px solid ${ball.border}`, 
 
                background: 
                  "radial-gradient(circle at 35% 30%, #ffffff 0%, #f4f5f7 55%, #d8dce2 100%)", 
 
                boxShadow: 
                  ` 
                  0 0 7px ${ball.glow}, 
                  inset 0 1px 3px rgba(255,255,255,0.9), 
                  inset 0 -3px 5px rgba(0,0,0,0.18), 
                  0 2px 4px rgba(0,0,0,0.45) 
                  `, 
 
                display: "flex", 
 
                flexDirection: "column", 
 
                alignItems: "center", 
 
                justifyContent: "center", 
 
                boxSizing: "border-box", 
 
                opacity: 
                  Math.max( 
                    0.55, 
                    1 - idx * 0.08 
                  ), 
 
                flexShrink: 0, 
              }} 
            > 
 
              {/* LETTER */} 
 
              <div 
                style={{ 
                  fontSize: "120px", 
 
                  fontWeight: "900", 
 
                  color: "#000000", 
 
                  lineHeight: "1", 
 
                  marginBottom: "3px", 
                }} 
              > 
                {letter} 
              </div> 
 
 
              {/* NUMBER */} 
 
              <div 
                style={{ 
                  fontSize: "170px", 
 
                  fontWeight: "900", 
 
                  color: "#000000", 
 
                  lineHeight: "0.9", 
                }} 
              > 
                {num} 
              </div> 
 
            </div> 
 
          ); 
 
        }) 
 
      ) : ( 
 
        <div 
          style={{ 
            fontSize: "20px", 
 
            color: "#4b5970", 
 
            fontStyle: "italic", 
          }} 
        > 
          {t.waitingToBegin} 
        </div> 
 
      )} 
 
    </div> 
   {/* ============================================================
    RIGHT — SHOW/HIDE SOLD CARTELAS BUTTON
    ============================================================ */}

<button
  type="button"
  onClick={() => setShowSoldCartelas((prev) => !prev)}
  title={
    showSoldCartelas
      ? "Hide sold Cartelas"
      : "Show sold Cartelas"
  }
  style={{
    width: "72px",
    height: "72px",

    borderRadius: "18px",

    /* GLASS EFFECT */
    border: "1px solid rgba(255, 255, 255, 0.28)",


   background: "rgba(10, 20, 35, 0.15)",
backdropFilter: "blur(0px)",
WebkitBackdropFilter: "blur(4px)",
    color: "#00f0ff",

    cursor: "pointer",

    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    fontSize: "35px",
    fontWeight: "900",

    padding: 0,
    margin: 0,

    lineHeight: 1,

    position: "absolute",

    right: "6px",
    top: "60%",

    transform: "translateY(-50%)",

    zIndex: 1000001,

    /* GLASS SHADOW */
    boxShadow:
      "0 8px 25px rgba(0, 0, 0, 0.35), " +
      "inset 0 1px 1px rgba(255,255,255,0.25)",

    flexShrink: 0,

    /* keeps background/content visible through it */
    overflow: "hidden",
  }}
>
  {showSoldCartelas ? "◀" : "▶"}
</button>
</div> </div> </div>


  </div> 
 


 

{/* ============================================================
    RIGHT SIDE — KEEP YOUR EXISTING VERTICAL COLUMN HERE
    ============================================================ */}

{/* 🚨 STRICTLY FORCED VERTICAL COLUMN */}

<div 
  style={{ 
    display: "flex", 
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center", 
    gap: "18px",
    flexShrink: 0,
    width: "max-content"
  }}
>
 {/* =======================================================
    🏆 ITEM 1: WINNING PATTERN PREVIEW CARD
    ======================================================= */}
{activeWinningPattern && (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "5px",
      width: "100%"
    }}
  >
    {/* 🏆 TITLE */}
    <div
      style={{
        fontSize: "0px",
        fontWeight: "900",
        color: "#ffffff", /* Fixed to white for dark backgrounds */
        letterSpacing: "0.7px",
        marginBottom: "2px",
        textAlign: "center",
      }}
    >
      🏆 {activeWinningPattern} PATTERN
      {activeWinningPattern > 1 ? "S" : ""}
    </div>

    {/* 🎟️ BINGO CARD MATRIX */}
    <div
      style={{
        width: "380px",
        height: "420px",
        background: "#dce8f2",
        border: "2px solid #657789",
        borderRadius: "6px",
        overflow: "hidden",
        boxSizing: "border-box",
        boxShadow: "0 2px 5px rgba(0,0,0,0.18)",
      }}
    >
      {/* 🔤 BINGO HEADER */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          height: "27px",
          background: "#536b82",
          borderBottom: "2px solid #71869a",
        }}
      >
        {["B", "I", "N", "G", "O"].map((letter) => (
          <div
            key={letter}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#0054b8",
              fontSize: "23px",
              fontWeight: "900",
              textShadow: "0 1px 1px rgba(0,0,0,0.25)",
              borderRight: "1px solid rgba(255,255,255,0.18)",
              boxSizing: "border-box",
            }}
          >
            {letter}
          </div>
        ))}
      </div>

      {/* 🔲 5 × 5 GRID */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gridTemplateRows: "repeat(5, 1fr)",
          width: "100%",
          height: "calc(100% - 27px)",
          background: "#dce8f2",
        }}
      >
        {Array.from({ length: 25 }).map((_, index) => {
          const row = Math.floor(index / 5);
          const col = index % 5;
          const cellKey = `${row}-${col}`;

          const highlighted = displayedWinningPatterns?.includes(cellKey) ?? false;

          return (
            <div
              key={index}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: highlighted ? "#cbdbea" : "#e3edf5",
                borderRight: col < 4 ? "1px solid #91a5b8" : "none",
                borderBottom: row < 4 ? "1px solid #91a5b8" : "none",
                boxSizing: "border-box",
              }}
            >
              {/* 🔵 WINNING CIRCLE */}
              {highlighted && (
                <div
                  style={{
                    width: "72%",
                    height: "72%",
                    maxWidth: "24px",
                    maxHeight: "24px",
                    minWidth: "11px",
                    minHeight: "11px",
                    borderRadius: "50%",
                    background: "radial-gradient(circle at 35% 30%, #4d9cff, #0066d6 65%, #0054b8)",
                    border: "1px solid #004fa8",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.25)",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  </div>
)}

{/* =======================================================
    💰 ITEM 2B: GAME PRIZE / NET INCOME
    ======================================================= */}
<div
  className="game-prize-section"
  style={{
    width: "95%",
   
    marginTop: "6px",
    padding: "10px 6px",
    background: "rgba(13, 29, 45, 0.6)",
    borderRadius: "14px",
    border: "1px solid rgba(255, 255, 255, 0.08)",
    backdropFilter: "blur(4px)",
    boxShadow: "0 0 12px rgba(8, 7, 7, 0.95)",
    textAlign: "center",
    boxSizing: "border-box",
  }}
>
  {/* PRIZE TITLE */}
  <div
    style={{
      fontSize: "105px",
      color: "#ffffffff",
      fontWeight: "bold",
      letterSpacing: "1px",
      lineHeight: "1",
      marginBottom: "4px",
    }}
  >
    ደራሽ
  </div>

  {/* PRIZE VALUE */}
  <div
    style={{
      fontSize: "110px",
      color: "#ffffffff",
      fontWeight: "900",
      textShadow: "0 0 12px rgba(2, 2, 2, 0.07)",
      lineHeight: "1.1",
    }}
  >
    {game.netIncome ? game.netIncome : game.prize}
  </div>
</div>

   
  {/* =======================================================
        ITEM 3: High-Visibility Current Called Display
        ======================================================= */}
  {/* CALLING HISTORY TITLE + COUNT */}

<div
  style={{
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center"
    ,
    
    gap: "2px",
    marginBottom: "5px",
    color: "#8c9cb3",
    fontWeight: "bold",
  }}
>
  {/* TOTAL CALLS */}
  <span
    style={{
      fontSize: "40px",
      color: "#ffffff",
              marginTop: "56px",
      fontWeight: "900",
      letterSpacing: "2px",
      lineHeight: "1",
    }}
  >
    TOTAL CALLS
  </span>

  {/* NUMBER */}
  <span
    style={{
      fontSize: "219px",
      color: "#ffffff",
      fontWeight: "900",
      lineHeight: "0.9",
    }}
  >
    {called.length}
  </span>
</div>
    {/* =======================================================
        🎙️ ITEM 4: TEXT-ONLY COUNTDOWN DISPLAY
        ======================================================= */}
   {/* =========================================================================
    🎙️ ITEM 4: RECTANGULAR EDITABLE COUNTDOWN DISPLAY (100% FIXED STATIC "s")
    ========================================================================= */}
{(() => {
  // 🎨 EDITABLE STYLE CONFIGURATION VARIABLES
  const BOX_WIDTH = "50%";        // Width of the rectangle box container
  const BOX_HEIGHT = "150px";     // Height of the rectangle box container
  const BOX_BG = "#09090a";       // Background color
  const BOX_BORDER = "1px solid rgba(12, 12, 12, 0)";
  const BOX_RADIUS = "8px";       // Box corner roundness

  const FONT_SIZE = "160px";       // Countdown font size
  const FONT_WEIGHT = "3000";     // Countdown font weight

  // Editable individual state text colors
  const COLOR_VOICE = "#ffffffff";
  const COLOR_DELAY = "#ffffffff";

  return (
    <div
      style={{
        width: "100%",
        borderTop: "1px solid rgba(255,255,255,0.05)",
        paddingTop: "12px",
        marginTop: "50px",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        className="countdown-rectangular-box"
        style={{
          fontStyle: "normal",
          display: "flex",
          alignItems: "center",
          flexDirection: "column",
          justifyContent: "center",
          flexShrink: 0,
          width: BOX_WIDTH,
          height: BOX_HEIGHT,
          background: BOX_BG,
          border: BOX_BORDER,
          borderRadius: BOX_RADIUS,
          boxSizing: "border-box",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.9)",
        }}
      >
 
     
 {/* NEXT CALL */} 
        <div 
          style={{ 
            color: "#ffffff", 
            fontSize: "32px", 
            fontWeight: "900", 
            lineHeight: "1", 
            marginBottom: "6px", 
          }} 
        > 
          NEXT CALL 
        </div> 
 
        {/* CONTAINER FOR THE NUMBER AND THE PERMANENT "s" Suffix */} 
        <div  
          style={{  
            display: "inline-flex",  
            alignItems: "baseline",  
            lineHeight: "1"  
          }} 
        > 
           
          {/* THE CHANGING NUMBER: This is the ONLY thing that swaps/changes */} 
          <span 
            style={{ 
              fontSize: FONT_SIZE, 
              color: "#ffffff",
              fontWeight: FONT_WEIGHT, 
              fontVariantNumeric: "tabular-nums", 
              display: "inline-block", 
              minWidth: "1.2ch", 
              textAlign: "right" 
            }} 
          > 
            {paused ? ( 
              /* If game is paused, keep the last number or show 0 so layout doesn't shrink */ 
              "0" 
            ) : current && audioDuration > 0 && audioCurrentTime < audioDuration ? ( 
              /* Voice playback number */ 
              <span style={{ color: COLOR_VOICE }}> 
                {Math.ceil(Math.max(0, audioDuration - audioCurrentTime))} 
              </span> 
            ) : current && callIntervalTimeLeft > 0 ? ( 
              /* Delay pacing interval number */ 
              <span style={{ color: COLOR_DELAY }}> 
                {Math.ceil(callIntervalTimeLeft)} 
              </span> 
            ) : ( 
              /* Default/Finished fallback value */ 
              "0" 
            )} 
          </span> 
 
          {/* ✨ THE FIX: PERMANENT, IMMOVABLE "s" LETTER LETTER ANCHOR */} 
          {/* This letter never hides, never changes, and never blinks! */} 
          <span 
            style={{ 
              color: "#ffffff", 
              fontSize: FONT_SIZE, 
              fontWeight: FONT_WEIGHT, 
              display: "inline-block", 
              marginLeft: "4px" 
            }} 
          > 
            s 
          </span> 
 
        </div> 
 
      </div> 
    </div> 
  ); 
})()}  



{/* =======================================================
    💙 ITEM 2A: CARD VERIFICATION + PLAY / PAUSE
    ======================================================= */}
<div
  className="left-panel-controls"
  style={{
    padding: "6px",
     marginTop: "65px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    borderTop: "1px solid rgba(255,255,255,0.05)",
    width: "95%",
    justifyContent: "center",
    position: "relative",
    zIndex: 1,
  }}
>
  {/*CARD ID VERIFICATION  */}
  <div
    style={{
      display: "flex",
       marginTop: "15px",
        fontSize: "27px",
      flexDirection: "column",
      gap: "4px",
    }}
  >
    <input
      type="text"
      value={cartelaId}
      onChange={(e) => setCartelaId(e.target.value)}
      placeholder={t.cardIdPlaceholder}
      style={{
        background: "rgba(12, 22, 45, 0.85)",
        border: "1.5px solid #edf6ef",
        color: "#ffffff",
        borderRadius: "30px",
        padding: "3px 10px",
        fontSize: "50px",
        fontWeight: "bold",
        outline: "none",
        textAlign: "center",
        height: "67px",
        boxShadow: "0 0 8px rgba(0, 255, 55, 0.25)",
      }}
    />

    <button
      className="ctrl-btn green-border"
      style={{
        justifyContent: "center",
        padding: "2px",
        marginTop: "15px",
        fontSize: "35px",
        background: "rgb(25, 111, 216)",
        fontWeight: "bold",
        letterSpacing: "0.5px",
        borderRadius: "30px",
        height: "70px",
        boxShadow: "0 0 10px rgba(0, 84, 184, 0.3)",
        cursor: "pointer",
      }}
      onClick={checkWinner}
    >
      <span>{t.verifyCard}</span>
    </button>
  </div>

  {/* PLAY / PAUSE */}
  <div
    className="play-pause-card"
    style={{
      padding: "6px",
      background: "rgba(13, 29, 45, 0.6)",
      borderRadius: "14px",
      border: "1px solid rgba(255, 255, 255, 0.08)",
      backdropFilter: "blur(4px)",
      boxShadow: "0 0 12px rgba(8, 7, 7, 0.95)",
    }}
  >
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <button
        className="ctrl-btn gold-border"
        style={{
          padding: "2px 8px",
          fontSize: "40px",
          fontWeight: "800",
          background: "#e01010",
          flex: 1,
          justifyContent: "center",
          borderRadius: "100px",
          height: "70px",
          color: "#ffffffff",
          boxShadow: "0 0 10px rgba(245, 243, 243, 0.94)",
          cursor: "pointer",
        }}
        onClick={togglePlayPause}
      >
        <span>{paused ? t.play : t.pause}</span>
      </button>
    </div>
  </div>
</div>

  </div> {/* Closes vertical column wrapper */}
</div> {/* Closes horizontal side-by-side board wrapper */}
  
  {/* =======================================================
    2. MIDDLE CONTROLS ROW (TOUCHING IMMEDIATELY UNDER THE BOARD)
    ======================================================= */}
<div 
  style={{ 
    display: "flex", 
    alignItems: "center", 
    justifyContent: "center", /* Packs everything closely into the center */
    gap: "20px",              /* Tight spacing between items */
    margin: "0 auto",         /* Centers the container horizontally */
    padding: "4px 24px",      /* Small padding to keep things compact */
    width: "max-content",     /* Prevents container from stretching across the screen */
    background: "rgba(255, 255, 255, 0.02)",
    borderRadius: "12px",
    border: "1px solid rgba(255, 255, 255, 0.05)"
  }}
>
  
  {/* 💡 PASTE YOUR MIDDLE ITEMS (LIKE THE BALL MIXER) DIRECTLY IN HERE */}




          
         {/* ============================================================
    CENTER AREA: WINNING PATTERN (LEFT) + ROLLING MACHINE (RIGHT)
    ============================================================ */}
<div
  style={{
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: "16px",
    width: "100%",
    height: "100%",
    boxSizing: "border-box",
  }}
>
  {checkedCartela && (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(0, 0, 0, 0.65)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "8px",
        boxSizing: "border-box",
      }}
    >
     {/* VERIFICATION CARTELA */}
<div className="check-card-dialog">
  <div className="check-card-titlebar">
    <span>Check Card</span>

    <button
      type="button"
      onClick={closeVerificationBoard}
      aria-label="Close verification"
    >
      ×
    </button>
  </div>

  <div className="check-card-body">
    <div
      className="check-card-status"
      data-winner={verificationStatus === "WINNER"}
      role="status"
    >
      Card {checkedCartela.id || checkedCartela.cartelaId}
      {" → "}
      {verificationStatus === "WINNER"
        ? `${t.winner}!`
        : verificationStatus === "CHECKING"
          ? "Checking..."
          : "አልዘጋም!"}
    </div>

    <div className="check-card-board">
      <div className="check-card-letters">
        {["B", "I", "N", "G", "O"].map(letter => (
          <div key={letter} data-letter={letter}>
            {letter}
          </div>
        ))}
      </div>

      <div className="check-card-numbers">
        {checkedCartela.matrix.map((row, rIdx) =>
          row.map((cell, cIdx) => {
            const isFree = cell === "FREE";

            // Accept numbers such as 14, "B14", or "B 14".
            const parseNumber = value => {
              const match = String(value).trim().match(/\d+/);
              return match ? Number(match[0]) : NaN;
            };

            const num = isFree ? null : parseNumber(cell);

            const isCalled =
              !isFree &&
              called.some(item => parseNumber(item) === num);

            const isWinnerCell =
              verificationStatus === "WINNER" &&
              winningCells.includes(`${rIdx}-${cIdx}`);

            return (
              <div
                key={`${rIdx}-${cIdx}`}
                className="check-card-cell"
                data-called={isCalled}
                data-free={isFree}
                data-winner={isWinnerCell}
              >
                {isFree ? "FREE" : num}
              </div>
            );
          })
        )}
      </div>
    </div>
  </div>
</div>
    </div>
  )}
</div>
 </div>       
   {/* =========================================================
    SOLD CARTELAS OVERLAY
    ALL NUMBERS VISIBLE — NO SCROLLING
    ========================================================= */}
{showSoldCartelas && (
  <div
    style={{
      position: "fixed",

      top: "50%",
      left: "50%",

      transform: "translate(-50%, -50%)",

      width: "min(92vw, 1600px)",

      maxHeight: "80vh",

      background: "rgba(5, 12, 30, 0.98)",

      border: "3px solid rgba(0, 240, 255, 0.85)",

      borderRadius: "16px",

      padding: "18px",

      boxSizing: "border-box",

      zIndex: 999999,

      boxShadow:
        "0 12px 45px rgba(0, 0, 0, 0.9)",

      display: "flex",

      flexDirection: "column",

      alignItems: "center",

      justifyContent: "center"
    }}
  >
    {/* =====================================================
        PRIZE HISTORY
        ===================================================== */}

<button
  onClick={() => setShowPrizeHistory(prev => !prev)}
  style={{
    padding: "12px 22px",
    background: "#0015ffeb",
    color: "#000",
    border: "none",
    borderRadius: "10px",
    fontSize: "35px",
    fontWeight: "900",
    cursor: "pointer",
  }}
>
  ደራሽ HISTORY 
</button>

{/* =====================================================
    PREVIOUS PRIZE HISTORY — LAST 3 ONLY
    ===================================================== */}

{showPrizeHistory && (
  <div
    style={{
      width: "100%",
      flexShrink: 0,
      marginBottom: "18px",
      padding: "12px 16px",
      boxSizing: "border-box",
      background: "rgba(255, 215, 0, 0.08)",
      border: "2px solid rgba(255, 215, 0, 0.55)",
      borderRadius: "14px",
    }}
  >
    <div
      style={{
        textAlign: "center",
        color: "#ffd700",
        fontSize: "32px",
        fontWeight: "900",
        marginBottom: "10px",
      }}
    >
      🏆 PREVIOUS PRIZES
    </div>

    {prizeHistory.length === 0 ? (

      /* NO PREVIOUS PRIZES */
      <div
        style={{
          textAlign: "center",
          color: "#ffffff",
          fontSize: "65px",
          fontWeight: "900",
        }}
      >
        0
      </div>

    ) : (

      /* ONLY LAST 3 PREVIOUS PRIZES */
      <div
        style={{
          width: "100%",
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "8px",
        }}
      >
        {prizeHistory
          .slice(0, 3)
          .map((item, index) => (
            <div
              key={`${item.game_id || item.id}-${index}`}
              style={{
                padding: "8px",
                textAlign: "center",
                background: "rgba(255, 255, 255, 0.05)",
                border:
                  "1px solid rgba(255, 215, 0, 0.35)",
                borderRadius: "8px",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  color: "#ffd700",
                  fontSize: "18px",
                  fontWeight: "900",
                }}
              >
                PREVIOUS {index + 1}
              </div>

              <div
                style={{
                  color: "#ffffff",
                  fontSize: "65px",
                  fontWeight: "900",
                  marginTop: "3px",
                }}
              >
                {Number(item.prize || 0).toLocaleString()}
              </div>

              <div
                style={{
                  color: "#888888",
                  fontSize: "10px",
                  marginTop: "2px",
                }}
              >
                {item.game_id || `#${item.id || ""}`}
              </div>
            </div>
          ))}
      </div>
    )}
  </div>
)}
    {/* =====================================================
        TITLE
        ===================================================== */}
    <div
      style={{
        color: "#00f0ff",

        fontSize: "50px",

        fontWeight: "bold",

        marginBottom: "14px",

        textAlign: "center"
      }}
    >
    Kartelaawwan qabaman \ የተያዙ ካርቴላዎች ({soldCartelaIds.length})
    </div>


    {/* =====================================================
        ALL CARTELA NUMBERS
        NO SCROLL
        AUTOMATIC GRID
        ===================================================== */}
    {soldCartelaIds.length > 0 ? (

      <div
        style={{
          width: "100%",

          display: "grid",

          gridTemplateColumns:
            "repeat(auto-fit, minmax(65px, 1fr))",

          gap: "57px",

          alignItems: "center",

          justifyItems: "center",

          boxSizing: "border-box"
        }}
      >

        {soldCartelaIds.map((num) => (

          <div
            key={num}
            style={{
              width: "100%",

              minWidth: "60px",

              maxWidth: "90px",

              height: "55px",

              display: "flex",

              alignItems: "center",

              justifyContent: "center",

              

              color: "#ffffff",

              fontSize: "68px",

              fontWeight: "bold",

              boxSizing: "border-box"
            }}
          >
            {num}
          </div>

        ))}

      </div>

    ) : (

      <div
        style={{
          color: "#aaaaaa",

          fontSize: "18px",

          padding: "20px"
        }}
      >
        No sold cartelas
      </div>

    )}

  </div>
)}
   <button
  type="button"
  onClick={() => setShowGameControls((prev) => !prev)}
  title={showGameControls ? "Hide game controls" : "Show game controls"}
  style={{
    width: "43px",
    height: "24px",
    minWidth: "44px",
    minHeight: "24px",

    borderRadius: "4px",
    border: "1px solid rgba(0,240,255,0.8)",
    background: "rgba(0,0,0,0.65)",
    color: "#00f0ff",

    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    fontSize: "60px",
    fontWeight: "bold",
    padding: 0,
    margin: 0,
    lineHeight: 1,

    boxShadow: "0 1px 6px rgba(0,0,0,0.6)",

    position: "absolute",
    right: "4px",
    top: "95%",
    transform: "translateY(-50%)",

    zIndex: 1000001,
  }}
>
  
 
  {showGameControls ? "◀" : "▶"}
</button>
         

        {/* --- 4. REMAINING UI / FOOTER CONSOLE BAR (TOUCHES CALLED BALLS IMMEDIATELY) --- */}
       {/* =========================================================
    SMALL GAME CONTROLS SHOW / HIDE
    ========================================================= */}

<div
  style={{
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "102px",
    height: "42px",
    flexShrink: 0,
    zIndex: 1000000,
  }}
>

  {/* =======================================================
      SMALL SHOW / HIDE ARROW
      ======================================================= */}

 
  {/* =======================================================
      CONTROLS PANEL
      ======================================================= */}

  {showGameControls && (
  <div
    style={{
      position: "fixed",
      top: "50%",
      right: "20px",
      transform: "translateY(-50%)",
      width: "700px",
      padding: "46px",
      background: "rgba(5,12,30,0.98)",
      border: "2px solid rgba(0,240,255,0.8)",
      borderRadius: "14px",
      boxSizing: "border-box",
      zIndex: 999999,
      boxShadow: "0 10px 40px rgba(0,0,0,0.85)",
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      gap: "14px",
    }}
  >

      {/* =====================================================
          VOICE MODE
          ===================================================== */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
 
          justifyContent: "space-between",
          gap: "10px",
        }}
      >

        <span
          style={{
            color: "#fff",
            fontWeight: "bold",
            fontSize: "45px",
          }}
        >
          🎙️ VOICE
        </span>

      <select
  value={game?.voiceMode || "recorded-oromo"}
  style={{
    fontSize: "35px",
    fontWeight: "bold",
  }}
  onChange={(e) => {
    const selectedVoice = e.target.value;

    setGame((prev) => ({
      ...prev,
      voiceMode: selectedVoice,
      speechLang:
        selectedVoice === "recorded-oromo"
          ? "om-ET"
          : "en-US",
    }));

    const currentUserRaw =
      localStorage.getItem("currentUser");

    if (!currentUserRaw) {
      console.warn(
        "⚠️ CURRENT USER NOT FOUND — VOICE NOT SAVED"
      );
      return;
    }

    try {
      const currentUser =
        JSON.parse(currentUserRaw);

      const cashierId =
        currentUser?.username;

      if (!cashierId) {
        console.warn(
          "⚠️ CASHIER USERNAME NOT FOUND"
        );
        return;
      }

      const voiceKey =
        `cashier_voice_selection_${cashierId}`;

      // 💾 Permanent until cashier changes it
      saveGameSetting(
        voiceKey,
        selectedVoice
      );

      console.log(
        "💾 VOICE APPLIED:",
        {
          cashier: cashierId,
          voice: selectedVoice,
          key: voiceKey,
        }
      );

    } catch (error) {
      console.error(
        "❌ FAILED TO SAVE CASHIER VOICE:",
        error
      );
    }
  }}
>
  <option value="recorded-oromo">
    🟢 arada1
  </option>

  <option value="voice2">
    🎙️ arada bass
  </option>

  <option value="voice3">
    🎙️ arada bass1
  </option>

  <option value="voice4">
    🎙️ Voice 4
  </option>

  <option value="voice5">
    🎙️ Voice 5
  </option>

  <option value="voice6">
    🎙️ Voice 6
  </option>
</select>

      </div>


      {/* =====================================================
          CALL SPEED
          ===================================================== */}

      <div
        className="call-interval-control"
        style={{
          width: "100%",
        }}
      >

        <div
          className="call-interval-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >

          <span
            style={{
              color: "#fff",
              fontWeight: "bold",
              fontSize: "45px",
            }}
          >
            CALL SPEED
          </span>


          <div
            className="call-interval-adjust"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >

            {/* MINUS */}

            <button
              type="button"
              className="interval-minus"
              onClick={() => {

                const current =
                  Number(callInterval);

                const safeCurrent =
                  Number.isFinite(current)
                    ? current
                    : 5;

                const newValue =
                  Math.max(
                    0,
                    safeCurrent - 1
                  );

                setCallInterval(newValue);

                console.log(
                  "➖ CALL SPEED:",
                  newValue,
                  "SECONDS"
                );

              }}
              style={{
                width: "60px",
                height: "60px",

                borderRadius: "6px",

                border:
                  "1px solid #00f0ff",

                background:
                  "rgba(0,240,255,0.12)",

                color: "#00f0ff",

                fontSize: "60px",

                fontWeight: "bold",

                cursor: "pointer",

                padding: 0,
              }}
            >
              −
            </button>


            {/* VALUE */}

            <strong
              className="interval-value"
              style={{
                minWidth: "45px",
                textAlign: "center",
                color: "#fff",
                fontSize: "57px",
              }}
            >
              {Number(callInterval)}s
            </strong>


            {/* PLUS */}

            <button
              type="button"
              className="interval-plus"
              onClick={() => {

                const current =
                  Number(callInterval);

                const safeCurrent =
                  Number.isFinite(current)
                    ? current
                    : 5;

                const newValue =
                  Math.min(
                    15,
                    safeCurrent + 1
                  );

                setCallInterval(newValue);

                console.log(
                  "➕ CALL SPEED:",
                  newValue,
                  "SECONDS"
                );

              }}
              style={{
                width: "60px",
                height: "60px",

                borderRadius: "6px",

                border:
                  "1px solid #00f0ff",

                background:
                  "rgba(0,240,255,0.12)",

                color: "#00f0ff",

                fontSize: "60px",

                fontWeight: "bold",

                cursor: "pointer",

                padding: 0,
              }}
            >
              +
            </button>

          </div>

        </div>

      </div>


      {/* =====================================================
          VOLUME
          ===================================================== */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
         
          gap: "10px",
          width: "100%",
        }}
      >

        <span
          style={{
            color: "#fff",
            fontWeight: "bold",
            fontSize: "55px",
            whiteSpace: "nowrap",
          }}
        >
          🔊 Volume
        </span>


        <input
        
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(volume * 100)}
          onChange={(e) => {

            const newVolume =
              Number(e.target.value) / 100;

            setVolume(newVolume);

            volumeRef.current =
              newVolume;

            if (activeAudioRef.current) {

              activeAudioRef.current.volume =
                newVolume;

            }

          }}
          style={{
            flex: 1,
           
    

            minWidth: 0,
            cursor: "pointer",
          }}
        />


        <span
          style={{
            minWidth: "45px",
           
    fontSize: "45px",
    fontWeight: "bold",

            textAlign: "right",
            color: "#fff",
          }}
        >
          {Math.round(volume * 100)}%
        </span>

      </div>


      {/* =====================================================
          VOICE SPEED
          ===================================================== */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          width: "100%",
        }}
      >

        <span
          style={{
            color: "#fff",
            fontWeight: "600",
            fontSize: "55px",
          }}
        >
          Voice Speed
        </span>


        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >

          <button
            type="button"
            onClick={decreaseVoiceSpeed}
            style={{
              width: "62px",
              height: "62px",

              padding: 0,

              fontSize: "58px",
              fontWeight: "bold",

              cursor: "pointer",

              borderRadius: "6px",

              border:
                "1px solid #00f0ff",

              background:
                "rgba(0,240,255,0.12)",

              color: "#00f0ff",
            }}
          >
            −
          </button>


          <span
            style={{
              minWidth: "50px",
              textAlign: "center",
               fontSize: "48px",
              color: "#fff",
              fontWeight: "bold",
            }}
          >
            {voiceSpeed.toFixed(1)}×
          </span>


          <button
            type="button"
            onClick={increaseVoiceSpeed}
            style={{
              width: "62px",
              height: "62px",

              padding: 0,

              fontSize: "58px",
              fontWeight: "bold",

              cursor: "pointer",

              borderRadius: "6px",

              border:
                "1px solid #00f0ff",

              background:
                "rgba(0,240,255,0.12)",

              color: "#00f0ff",
            }}
          >
            +
          </button>

        </div>

      </div>


      {/* =====================================================
          VOICE DEPTH
          ===================================================== */}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "6px",
          width: "100%",
        }}
      >

        <span
          style={{
            fontSize: "13px",
            fontWeight: "bold",
            color: "#00f0ff",
          }}
        >
          🎙️ VOICE DEPTH
        </span>


        <input
          type="range"
          min="-2"
          max="5"
          step="1"
          value={voiceDepth}
          onChange={(e) => {

            const value =
              Number(e.target.value);

            setVoiceDepth(value);

            voiceDepthRef.current =
              value;

            const cashierId =
              localStorage.getItem(
                "logged_in_cashier"
              );

            if (cashierId) {

              saveGameSetting(
                `cashier_voice_depth_${cashierId}`,
                String(value)
              );

            }

            console.log(
              "🎙️ NEW VOICE DEPTH:",
              value
            );

          }}
          style={{
            width: "100%",
            height: "6px",
            cursor: "pointer",
          }}
        />


        <span
          style={{
            fontSize: "12px",
            color: "#cbb42c",
            fontWeight: "bold",
          }}
        >
          {voiceDepth > 0
            ? `Deep +${voiceDepth}`
            : voiceDepth < 0
            ? `High ${voiceDepth}`
            : "Normal"}
        </span>

      </div>

    </div>
  )}

</div>

    </div>
  </div>
);   } 