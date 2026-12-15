"use client";

import { useEffect, useRef, useState } from "react";
import { product, site } from "@/lib/content";
import { publicPath } from "@/lib/public-path";

const src = publicPath("/audio/r4n.m4a");
const knownDuration = 1140;

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function KitAudio() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(knownDuration);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || missing) return;
    if (audio.readyState < 1 || !Number.isFinite(audio.duration)) return;
    setDuration(audio.duration);
    setCurrent(audio.currentTime);
    setReady(true);
  }, [missing]);

  function prime() {
    const audio = audioRef.current;
    if (!audio || missing || audio.readyState > 0) return;
    audio.preload = "auto";
    audio.load();
  }

  function toggle() {
    const audio = audioRef.current;
    if (!audio || missing) return;
    if (audio.paused) {
      if (audio.preload === "none") audio.preload = "auto";
      void audio.play();
    } else {
      audio.pause();
    }
  }

  function seek(value: number) {
    const audio = audioRef.current;
    if (!audio || !ready) return;
    audio.currentTime = value;
    setCurrent(value);
  }

  const progress = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <article className="listen-piece mt-6 w-full" data-playing={playing ? "true" : "false"}>
      <div className="relative mx-auto aspect-square w-[min(15.25rem,70vw)]">
        <span className="listen-ring listen-ring-b" aria-hidden />
        <span className="listen-ring listen-ring-a" aria-hidden />
        <div className="absolute inset-[18%] rounded-full bg-card-gold shadow-[inset_0_0_0_1px_rgba(78,69,62,0.14)]" />
        <button
          type="button"
          onPointerDown={prime}
          onClick={toggle}
          disabled={missing}
          aria-pressed={playing}
          aria-label={playing ? "Пауза" : "Пусни записа"}
          className="absolute top-1/2 left-1/2 flex h-[4.75rem] w-[4.75rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-clay text-paper transition hover:bg-ink disabled:cursor-default disabled:opacity-50"
        >
          {playing ? (
            <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden>
              <path d="M7 5h3.2v14H7V5Zm6.8 0H17v14h-3.2V5Z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7" aria-hidden>
              <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>

      <p className="mt-4 text-center text-[11px] font-medium uppercase tracking-[0.24em] text-accent">
        {playing ? "Слушаш" : "Запис"}
      </p>
      <h2 className="mt-2 text-center font-display text-[1.85rem] leading-tight tracking-tight sm:text-4xl">
        {product.title}
      </h2>
      <p className="mt-1.5 text-center text-sm font-light text-ink-soft">{site.name}</p>

      <div className="mt-5">
        <label className="sr-only" htmlFor="kit-audio-progress">
          Място в записа
        </label>
        <input
          id="kit-audio-progress"
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(current, duration || 0)}
          disabled={!ready}
          onChange={(event) => seek(Number(event.target.value))}
          className="listen-seek"
          style={{
            backgroundImage: `linear-gradient(to right, var(--clay) ${progress}%, rgba(78,69,62,0.16) ${progress}%)`,
            backgroundRepeat: "no-repeat",
            backgroundPosition: "center",
            backgroundSize: "100% 3px",
          }}
        />
        <div className="mt-2 flex justify-between font-display text-lg tabular-nums tracking-tight text-ink">
          <span>{formatTime(current)}</span>
          <span className="text-ink-soft">{missing ? "–:––" : formatTime(duration)}</span>
        </div>
      </div>

      {missing ? (
        <p className="mt-5 text-center text-sm font-light leading-relaxed text-ink-soft">
          Записът още не е качен. Когато файлът е тук, бутонът го пуска.
        </p>
      ) : null}

      <audio
          ref={audioRef}
          src={missing ? undefined : src}
          preload="none"
          className="hidden"
          onLoadedMetadata={(event) => {
            setDuration(event.currentTarget.duration);
            setReady(true);
          }}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setCurrent(0);
          }}
          onError={() => setMissing(true)}
        />
    </article>
  );
}
