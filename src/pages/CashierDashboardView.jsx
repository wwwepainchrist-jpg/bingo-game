import React from "react";
import "./CashierDashboardView.css";

const VOICES = [
  ["recorded-oromo", "Oromo voice"],
  ["voice2", "Voice 2"],
  ["voice3", "Voice 3"],
  ["voice4", "Voice 4"],
  ["voice5", "Voice 5"],
  ["voice6", "Voice 6"],
];

export default function CashierDashboardView({
  soldCartelas = [],
  selectedCartela = null,
  bet = 25,
  winningPatternCount = 1,
  gameStarted = false,
  starting = false,
  insufficient = false,
  loading = false,
  keyboardInput = "",
  voiceMode = "recorded-oromo",
  callSpeed = 5,
  onChooseCard,
  onKeyboardChange,
  onKeyboardSubmit,
  onDecreaseBet,
  onIncreaseBet,
  onPatternChange,
  onVoiceChange,
  onSpeedChange,
  onCreate,
  onReset,
  onShowFinance,
  onShowQr,
  onBack,
}) {
  const sold = new Set(soldCartelas);
  const locked = starting || gameStarted;
const previewPatterns = [
  [3, 8, 13, 18, 23],       // Vertical line
  [5, 6, 7, 8, 9],         // Horizontal line
  [0, 6, 12, 18, 24],      // Diagonal
  [4, 8, 12, 16, 20],      // Other diagonal
  [0, 4, 20, 24],          // Four corners
  [6, 8, 16, 18],          // Corners near FREE
  [1, 6, 11, 16, 21],
  [0, 5, 10, 15, 20],
  [4, 9, 14, 19, 24],
  [20, 21, 22, 23, 24],
];

const previewCount = Math.max(
  1,
  Math.min(10, Number(winningPatternCount) || 1)
);

const previewCells = new Set(
  winningPatternCount === "FULL_HOUSE"
    ? Array.from({ length: 25 }, (_, index) => index)
    : previewPatterns.slice(0, previewCount).flat()
);
  const currentVoice = VOICES.some(
    ([value]) => value === voiceMode
  )
    ? voiceMode
    : "recorded-oromo";

  const speedOptions = Array.from(
    new Set([
      ...Array.from({ length: 11 }, (_, index) => index),
      Number(callSpeed),
    ])
  )
    .filter(value => Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);

  return (
    <main className="csv-layout" aria-label="Cashier game setup">
      <section className="csv-cards" aria-label="Cartela selection">
        <div className="csv-grid">
          {Array.from(
            { length: 200 },
            (_, index) => index + 1
          ).map(number => (
            <button
              key={number}
              type="button"
              className={
                "csv-cell" +
                (sold.has(number)
                  ? " csv-sold"
                  : selectedCartela === number
                    ? " csv-selected"
                    : "")
              }
              disabled={locked || loading}
              aria-pressed={sold.has(number)}
              aria-label={
                `Cartela ${number}, ` +
                (sold.has(number)
                  ? "selected for sale"
                  : "available")
              }
              onClick={() => onChooseCard?.(number)}
            >
              {number}
            </button>
          ))}
        </div>
      </section>

      <aside className="csv-settings" aria-label="Game settings">
        <label className="csv-field">
          Game type
          <input
            value="Bingo 75"
            readOnly
            aria-label="Game type"
          />
        </label>

        <form
          className="csv-field"
          onSubmit={onKeyboardSubmit}
        >
          <label htmlFor="csv-card-number">
            Select card
          </label>

          <input
            id="csv-card-number"
            value={keyboardInput}
            onChange={event =>
              onKeyboardChange?.(event.target.value)
            }
            placeholder="Type # + Enter"
            autoComplete="off"
            disabled={locked || loading}
          />
        </form>

        <div className="csv-field">
          <span>Bet amount</span>

          <div className="csv-bet">
            <button
              type="button"
              onClick={onDecreaseBet}
              disabled={locked || loading || Number(bet) <= 5}
              aria-label="Decrease bet by 5"
            >
              −
            </button>

            <output aria-label="Bet amount">
              {bet}
            </output>

            <button
              type="button"
              onClick={onIncreaseBet}
              disabled={locked || loading}
              aria-label="Increase bet by 5"
            >
              +
            </button>
          </div>
        </div>

        <label className="csv-field">
          Winning patterns

          <select
            aria-label="Winning patterns"
            value={winningPatternCount}
            disabled={locked || loading}
            onChange={event =>
              onPatternChange?.(event.target.value)
            }
          >
            {Array.from(
              { length: 10 },
              (_, index) => index + 1
            ).map(count => (
              <option key={count} value={count}>
                {count} {count === 1 ? "pattern" : "patterns"}
              </option>
            ))}

            <option value="FULL_HOUSE">
              Full house
            </option>
          </select>
        </label>

        <label className="csv-field">
          Call speed

          <select
            aria-label="Call speed"
            value={callSpeed}
            disabled={locked || loading}
            onChange={event =>
              onSpeedChange?.(Number(event.target.value))
            }
          >
            {speedOptions.map(seconds => (
              <option key={seconds} value={seconds}>
                {seconds === 0
                  ? "No delay"
                  : `${seconds} seconds`}
              </option>
            ))}
          </select>
        </label>

        <label className="csv-field">
          Caller voice

          <select
            aria-label="Caller voice"
            value={currentVoice}
            disabled={locked || loading}
            onChange={event =>
              onVoiceChange?.(event.target.value)
            }
          >
            {VOICES.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <div className="csv-actions">
          <button
            type="button"
            className="csv-create"
            onClick={onCreate}
            disabled={
              loading ||
              starting ||
              insufficient ||
              gameStarted
            }
          >
           {starting
  ? "Creating..."
  : loading
    ? "Loading..."
    : "Create Game"}
          </button>

          <button
            type="button"
            className="csv-reset"
            onClick={onReset}
            disabled={locked || loading}
          >
            Reset Board
          </button>
        </div>

        <div className="csv-selection-count" role="status">
          Selected: {sold.size}
        </div>

        {insufficient && (
          <p className="csv-error" role="alert">
            Insufficient package balance
          </p>
        )}

        <nav className="csv-tools" aria-label="Cashier options">
          <button
  type="button"
  className="csv-history-button"
  onClick={onShowFinance}
>
  History
</button>

          <button type="button" onClick={onShowQr}>
            QR code
          </button>

          <button type="button" onClick={onBack}>
            ← Back
          </button>
        </nav>
      </aside>

      <aside
  className="csv-preview"
  aria-label="Winning pattern preview"
>
  <div
    className="csv-pattern"
    role="img"
    aria-label={
      winningPatternCount === "FULL_HOUSE"
        ? "Full house: all cells"
        : `Example combination of ${previewCount} winning patterns`
    }
  >
    <div className="csv-pattern-header">
      {["B", "I", "N", "G", "O"].map(letter => (
        <span key={letter}>{letter}</span>
      ))}
    </div>

    <div className="csv-pattern-grid">
      {Array.from({ length: 25 }, (_, index) => (
        <div key={index}>
          {(previewCells.has(index) || index === 12) && (
            <span
              className={
                index === 12
                  ? "csv-dot csv-free-dot"
                  : "csv-dot"
              }
            />
          )}
        </div>
      ))}
    </div>
  </div>

  <p>
    {winningPatternCount === "FULL_HOUSE"
      ? "Full house"
      : `Any ${previewCount} winning ${
          previewCount === 1 ? "pattern" : "patterns"
        }`}
  </p>
</aside>
    </main>
  );
}