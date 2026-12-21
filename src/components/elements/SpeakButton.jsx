import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, Volume2, X } from "lucide-react";
import "./SpeakButton.css";

// Reading text aloud with the browser's own voice (Web Speech API): free,
// nothing leaves the browser. One reading at a time across the app;
// starting another stops the first. While reading, a small player sits at
// the bottom of the screen: pause / play, a slider to drag to any
// sentence, and the speed.

const synth = () =>
  typeof window !== "undefined" && "speechSynthesis" in window
    ? window.speechSynthesis
    : null;

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const RATE_KEY = "speakRate";

function savedRate() {
  try {
    const r = Number(window.localStorage.getItem(RATE_KEY));
    return SPEEDS.includes(r) ? r : 1;
  } catch {
    return 1;
  }
}

// The one reading: who started it (`id`), its pieces, where it is,
// whether it's playing, and the speed.
let state = { id: null, chunks: [], index: 0, playing: false, rate: 1 };
let rateLoaded = false;
const listeners = new Set();
function update(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}
function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const getState = () => state;

// Notes and analyses as they'd be said: no markdown marks, table pipes,
// rules or links, and each line ending in a pause.
export function speakableText(text) {
  return String(text || "")
    .split(/\r?\n/)
    .filter((line) => !/^\s*\|?[\s:|=_*-]*[-=_*][\s:|=_*-]*$/.test(line)) // rules
    .map((line) =>
      line
        .replace(/https?:\/\/\S+/g, "link")
        .replace(/\*\*|__|`/g, "")
        .replace(/^\s*#{1,6}\s+/, "")
        .replace(/^\s*[-•*]\s+/, "")
        .replace(/\s*\|\s*/g, ", ")
        .replace(/→/g, ": ")
        .replace(/~\$/g, "about $")
        .trim()
        .replace(/^,\s*|,\s*$/g, ""),
    )
    .filter(Boolean)
    .map((line) => (/[.!?:;]$/.test(line) ? line : `${line}.`))
    .join(" ");
}

// Read a sentence at a time, so the slider can go to any sentence (and
// because browsers cut a long utterance off part way: Chrome after about
// 15 seconds). A sentence ends at . ! or ? before a space, so "1.1%" and
// "$2,850" stay whole; a very long one is split between words.
export function speechChunks(text, max = 200) {
  return String(text || "")
    .split(/(?<=[.!?]["”')]*)\s+/)
    .flatMap((sentence) =>
      sentence.length > max
        ? sentence.match(new RegExp(`\\S.{0,${max - 1}}(?=\\s|$)`, "g")) || [
            sentence,
          ]
        : [sentence],
    )
    .map((chunk) => chunk.trim())
    .filter(Boolean);
}

// Each start of speech gets a number, so the end of a piece that was
// cut off (by pause, a drag or a speed change) doesn't move things on.
let generation = 0;

function playFrom(index) {
  const s = synth();
  if (!s) return;
  const gen = ++generation;
  s.cancel();
  if (index >= state.chunks.length) {
    update({ playing: false, index: 0 });
    return;
  }
  update({ index, playing: true });
  const u = new window.SpeechSynthesisUtterance(state.chunks[index]);
  u.lang = "en-US";
  u.rate = state.rate;
  u.onend = () => gen === generation && playFrom(index + 1);
  u.onerror = (e) => {
    if (gen !== generation || e?.error === "interrupted") return;
    update({ playing: false });
  };
  s.speak(u);
}

function pause() {
  generation++;
  synth()?.cancel();
  update({ playing: false });
}

export function stopSpeaking() {
  generation++;
  synth()?.cancel();
  update({ id: null, chunks: [], index: 0, playing: false });
}

function start(id, text) {
  const chunks = speechChunks(speakableText(text));
  if (!chunks.length) return;
  if (!rateLoaded) {
    rateLoaded = true;
    update({ rate: savedRate() });
  }
  update({ id, chunks, index: 0 });
  playFrom(0);
}

function setRate(rate) {
  update({ rate });
  try {
    window.localStorage.setItem(RATE_KEY, String(rate));
  } catch {
    // Private mode: the speed just isn't remembered.
  }
  if (state.playing) playFrom(state.index);
}

// Dragging the slider moves at once; reading picks up from there when the
// drag settles, so it doesn't stutter through every sentence passed.
function useSeek() {
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (index) => {
    const wasPlaying = state.playing;
    generation++;
    synth()?.cancel();
    update({ index, playing: wasPlaying });
    clearTimeout(timer.current);
    if (wasPlaying) timer.current = setTimeout(() => playFrom(index), 250);
  };
}

function SpeechPlayer({ label }) {
  const { chunks, index, playing, rate } = useSyncExternalStore(
    subscribe,
    getState,
  );
  const seek = useSeek();
  const last = Math.max(0, chunks.length - 1);
  const player = (
    <div className="speech-player" role="region" aria-label={label}>
      <button
        type="button"
        className="speech-player-btn"
        onClick={() => (playing ? pause() : playFrom(index))}
        aria-label={playing ? "Pause" : "Play"}
        title={playing ? "Pause" : "Play"}
      >
        {playing ? (
          <Pause size={16} aria-hidden="true" />
        ) : (
          <Play size={16} aria-hidden="true" />
        )}
      </button>
      <div className="speech-player-track">
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={Math.min(index, last)}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={chunks.length < 2}
          aria-label="Where to listen from"
          aria-valuetext={`Part ${index + 1} of ${chunks.length}`}
        />
        <p className="speech-player-text" title={chunks[index]}>
          {chunks[index]}
        </p>
      </div>
      <span className="speech-player-pos">
        {Math.min(index + 1, chunks.length)}/{chunks.length}
      </span>
      <select
        className="speech-player-speed"
        value={rate}
        onChange={(e) => setRate(Number(e.target.value))}
        aria-label="Speed"
        title="Speed"
      >
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {s}×
          </option>
        ))}
      </select>
      <button
        type="button"
        className="speech-player-btn"
        onClick={stopSpeaking}
        aria-label="Stop reading"
        title="Stop reading"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
  return typeof document === "undefined"
    ? player
    : createPortal(player, document.body);
}

let nextId = 0;

// A speaker icon that reads `text` aloud and opens the player; clicking it
// again stops. Hidden when there's nothing to read or the browser can't
// speak. Stops reading when it goes away (the window closes).
export default function SpeakButton({ text, label = "Read aloud" }) {
  const [id] = useState(() => `speak-${++nextId}`);
  const { id: activeId } = useSyncExternalStore(subscribe, getState);
  const active = activeId === id;

  useEffect(
    () => () => {
      if (state.id === id) stopSpeaking();
    },
    [id],
  );

  if (!synth() || !String(text || "").trim()) return null;
  return (
    <>
      <button
        type="button"
        className={`speak-btn${active ? " is-speaking" : ""}`}
        onClick={() => (active ? stopSpeaking() : start(id, text))}
        aria-pressed={active}
        aria-label={active ? "Stop reading" : label}
        title={active ? "Stop reading" : label}
      >
        <Volume2 size={15} strokeWidth={2} aria-hidden="true" />
      </button>
      {active && <SpeechPlayer label={label} />}
    </>
  );
}
