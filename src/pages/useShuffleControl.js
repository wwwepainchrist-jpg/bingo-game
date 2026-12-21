import { useCallback, useEffect, useRef, useState } from "react";

export default function useShuffleControl({
  canShuffle,
  volume,
  onBlink,
}) {
  const [isShuffling, setIsShuffling] = useState(false);
  const current = useRef(null);

  const release = useCallback(() => {
    const run = current.current;
    current.current = null;

    if (!run) return;

    clearInterval(run.blinkTimer);
    clearInterval(run.watchdog);

    run.audio.onended = null;
    run.audio.onerror = null;
    run.audio.pause();
    run.audio.removeAttribute("src");
    run.audio.load();
  }, []);

  const stopShuffle = useCallback(() => {
    release();
    setIsShuffling(false);
    onBlink(null);
  }, [release, onBlink]);

  const startShuffle = useCallback(() => {
    if (!canShuffle || current.current) return;

    const audio = new Audio("/oromo/shuffle.mp3");
    audio.volume = Math.max(
      0,
      Math.min(1, Number(volume) || 0)
    );

    const run = {
      audio,
      blinkTimer: null,
      watchdog: null,
      time: 0,
      lastProgress: Date.now(),
    };

    current.current = run;
    setIsShuffling(true);

    const fail = error => {
      if (current.current !== run) return;

      console.error("Shuffle audio failed:", error);
      stopShuffle();

      window.alert(
        "Shuffle audio could not play. Try Shuffle again. " +
        "No numbers were called."
      );
    };

    const blink = () => {
      onBlink(Math.floor(Math.random() * 75) + 1);
    };

    blink();
    run.blinkTimer = setInterval(blink, 80);

    run.watchdog = setInterval(() => {
      if (current.current !== run) return;

      const time = Number(audio.currentTime) || 0;

      if (time > run.time + 0.01) {
        run.time = time;
        run.lastProgress = Date.now();
      }

      if (Date.now() - run.lastProgress >= 15000) {
        fail(new Error("Shuffle audio stopped progressing"));
      }
    }, 1000);

    audio.onended = () => {
      if (current.current === run) stopShuffle();
    };

    audio.onerror = () => {
      fail(
        audio.error ||
        new Error("Shuffle audio unavailable")
      );
    };

    try {
      const promise = audio.play();

      if (promise?.catch) {
        promise.catch(fail);
      }
    } catch (error) {
      fail(error);
    }
  }, [canShuffle, volume, onBlink, stopShuffle]);

  useEffect(() => {
    if (!canShuffle) stopShuffle();
  }, [canShuffle, stopShuffle]);

  useEffect(() => {
    if (current.current) {
      current.current.audio.volume = Math.max(
        0,
        Math.min(1, Number(volume) || 0)
      );
    }
  }, [volume]);

  useEffect(() => {
    return () => release();
  }, [release]);

  return {
    isShuffling,
    startShuffle,
    stopShuffle,
  };
}