import React from "react";
import "./BingoGameView.css";

const LETTERS = ["B", "I", "N", "G", "O"];

export default function BingoGameView({
  called = [],
  current = "",
  paused = true,
  blinkingNumber = null,
  patternCells = [],
  prize = 0,
  cardId = "",
  callInterval = 3,
  intervalRemaining = 0,
  audioDuration = 0,
  audioCurrentTime = 0,
  networkStatus = "online",
  isOffline = false,
  showRestored = false,
  onCardIdChange,
  onCheck,
  onTogglePlay,
  onEndGame,
  onShuffle,
isShuffling = false,
  onBack,
  cardsOpen = false,
settingsOpen = false,
  onShowCards,
  onShowSettings,
}) {
  const normalize = value =>
    String(value || "").trim().replace(/\s+/g, " ");

  const calledNumbers = new Set(called.map(normalize));
  const currentCall = normalize(current);
  const patterns = new Set(patternCells || []);

  const voiceRemaining = Math.max(
    0,
    Number(audioDuration) - Number(audioCurrentTime)
  );

  const nextSeconds = paused
    ? called.length
      ? 0
      : Number(callInterval) || 0
    : Math.ceil(
        voiceRemaining > 0
          ? voiceRemaining
          : Number(intervalRemaining) || 0
      );

  const message = isOffline
    ? "Offline — using saved game data"
    : networkStatus === "unstable"
      ? "Connection unstable"
      : showRestored
        ? "Connection restored"
        : "";

  return (
    <main className="bgv-stage" aria-label="Bingo game">
      {message && (
        <div className="bgv-network" role="status">
          {message}
        </div>
      )}

      <div className="bgv-layout">
        <div
          className="bgv-board-scroll"
          role="region"
          aria-label="Bingo number board"
          tabIndex={0}
        >
          <div
            className="bgv-board"
            role="table"
            aria-label="Called numbers, 1 to 75"
          >
            {LETTERS.map((letter, row) => (
              <div className="bgv-row" role="row" key={letter}>
                <div className="bgv-letter" role="rowheader">
                  {letter}
                </div>

                {Array.from({ length: 15 }, (_, index) => {
                  const number = row * 15 + index + 1;
                  const call = `${letter} ${number}`;
                  const isCurrent = currentCall === call;
                  const isCalled = calledNumbers.has(call);

                  return (
                    <div
                      key={number}
                      role="cell"
                      className={[
                        "bgv-number",
                        isCurrent ? "bgv-current" : "",
                        blinkingNumber === number
                          ? "bgv-blinking"
                          : "",
                      ].join(" ")}
                      data-called={isCalled}
                      aria-label={
                        `${call}, ` +
                        (isCurrent
                          ? "current call"
                          : isCalled
                            ? "called"
                            : "not called")
                      }
                    >
                      {number}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <aside
          className="bgv-sidebar"
          aria-label="Winning pattern and prize"
        >
          <div
            className="bgv-pattern"
            role="img"
            aria-label="Current winning pattern"
          >
            <div className="bgv-pattern-header">
              {LETTERS.map(letter => (
                <span key={letter}>{letter}</span>
              ))}
            </div>

            <div className="bgv-pattern-grid">
              {Array.from({ length: 25 }, (_, index) => {
                const cell =
                  `${Math.floor(index / 5)}-${index % 5}`;

                return (
                  <div className="bgv-pattern-cell" key={cell}>
                    {patterns.has(cell) && (
                      <span className="bgv-pattern-dot" />
                    )}

                    {index === 12 && !patterns.has(cell) && (
                      <span className="bgv-free">
                        FREE<br />SPACE
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bgv-prize">
            <span className="bgv-prize-label" lang="am">
              ደራሽ
            </span>
            <strong>{prize ?? 0}</strong>
          </div>
        </aside>

        <section
          className="bgv-console"
          aria-label="Calling controls"
        >
          <div className="bgv-current-area">
  <div
    className="bgv-ball-line"
    aria-label="Current and previous calls"
  >
    {[
      ...(currentCall ? [currentCall] : []),
      ...called.slice(0, -1).slice(-5).reverse(),
    ].map((call, index) => {
      const [letter, number] =
        String(call).trim().split(/\s+/);

      return (
        <div
          key={`${call}-${index}`}
          className={
            "bgv-call-ball" +
            (index === 0 ? " bgv-call-ball-main" : "")
          }
          data-letter={letter}
          aria-label={
            `${index === 0 ? "Current call" : "Previous call"}: ` +
            `${letter} ${number}`
          }
          role={index === 0 ? "status" : undefined}
          aria-live={index === 0 ? "polite" : undefined}
          aria-atomic={index === 0 ? "true" : undefined}
        >
          <span className="bgv-ball-letter">
            {letter}
          </span>

          <strong className="bgv-ball-number">
            {number}
          </strong>
        </div>
      );
    })}
  </div>

  <nav className="bgv-tools" aria-label="Game options">
    <button type="button" onClick={onBack}>
      ← Back
    </button>

    <button
      type="button"
      onClick={onShowCards}
      aria-expanded={cardsOpen}
    >
      Sold cards
    </button>

    <button
      type="button"
      onClick={onShowSettings}
      aria-expanded={settingsOpen}
    >
      Settings
    </button>
  </nav>
</div>

          <div className="bgv-stats">
            <div className="bgv-stat">
              <span>Next call</span>
              <strong>
                {Number.isFinite(nextSeconds) ? nextSeconds : 0}
                <small>s</small>
              </strong>
            </div>

            <div className="bgv-stat">
              <span>Total Calls</span>
              <strong>{called.length}</strong>
            </div>
          </div>

          <div className="bgv-actions">
            <form
              className="bgv-check"
              onSubmit={event => {
                event.preventDefault();

                if (String(cardId).trim()) {
                  onCheck?.();
                }
              }}
            >
              <input
                aria-label="Card number to check"
                autoComplete="off"
                inputMode="numeric"
                value={cardId}
                onChange={event =>
                  onCardIdChange?.(event.target.value)
                }
                placeholder="Check Board"
              />

              <button
                type="submit"
                disabled={!String(cardId).trim()}
              >
                Check
              </button>
            </form>

            <button
              type="button"
              className="bgv-play"
              onClick={onTogglePlay}
              disabled={called.length >= 75 && paused}
            >
              {called.length >= 75 && paused
                ? "All numbers called"
                : paused
                  ? called.length
                    ? "Resume Calling"
                    : "Start Calling"
                  : "Pause Calling"}
            </button>

            <div className="bgv-end-actions">
  <button
    type="button"
    onClick={onShuffle}
    disabled={!paused || isShuffling}
  >
    {isShuffling ? "Shuffling..." : "Shuffle"}
  </button>

  <button
    type="button"
    className="bgv-end"
    onClick={onEndGame}
  >
    End Game
  </button>
</div>
          </div>
        </section>
      </div>
    </main>
  );
}