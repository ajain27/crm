import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, Volume2, X } from "lucide-react";
import "./SpeakButton.css";
import { ELEMENTS_TEXT } from "../../constants/strings";

// Reading text aloud with the browser's own voice (Web Speech API): free,
// nothing leaves the browser. One reading at a time across the app;
// starting another stops the first. While reading, a small player sits at
// the bottom of the screen: pause / play, a slider to drag to any
// sentence, the speed, and the voice (accent), both remembered.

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

const VOICE_KEY = "speakVoice";

function saved(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Private mode: the choice just isn't remembered.
  }
}

// "en-GB" → "British English", "en-IN" → "English (India)".
function accentOf(lang) {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(lang) || lang;
  } catch {
    return lang;
  }
}

// The browser's voices to pick from: the English ones (all of them when it
// has none), grouped by accent. The list fills in after the page loads, so
// this follows the browser's voiceschanged.
export function useVoiceGroups() {
  const [voices, setVoices] = useState(() => synth()?.getVoices?.() || []);
  useEffect(() => {
    const s = synth();
    if (!s?.addEventListener) return undefined;
    const load = () => setVoices(s.getVoices());
    load();
    s.addEventListener("voiceschanged", load);
    return () => s.removeEventListener("voiceschanged", load);
  }, []);
  const english = voices.filter((v) => /^en\b/i.test(v.lang));
  const groups = new Map();
  for (const v of english.length ? english : voices) {
    const accent = accentOf(v.lang.replace("_", "-"));
    if (!groups.has(accent)) groups.set(accent, []);
    groups.get(accent).push(v);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([accent, list]) => ({
      accent,
      voices: list.sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

// The one reading: who started it (`id`), its pieces, where it is,
// whether it's playing, and the speed.
let state = {
  id: null,
  chunks: [],
  index: 0,
  playing: false,
  rate: 1,
  voiceURI: "",
};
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
  const voice = state.voiceURI
    ? s.getVoices?.().find((v) => v.voiceURI === state.voiceURI)
    : null;
  if (voice) u.voice = voice;
  u.lang = voice?.lang || "en-US";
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
    update({ rate: savedRate(), voiceURI: saved(VOICE_KEY) || "" });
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

function setVoice(voiceURI) {
  update({ voiceURI });
  save(VOICE_KEY, voiceURI);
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
  const voiceGroups = useVoiceGroups();
  const { chunks, index, playing, rate, voiceURI } = useSyncExternalStore(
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
        aria-label={playing ? ELEMENTS_TEXT.pause : ELEMENTS_TEXT.play}
        title={playing ? ELEMENTS_TEXT.pause : ELEMENTS_TEXT.play}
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
          aria-label={ELEMENTS_TEXT.whereToListenFrom}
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
        aria-label={ELEMENTS_TEXT.speed}
        title={ELEMENTS_TEXT.speed}
      >
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {s}×
          </option>
        ))}
      </select>
      <button
        type="button"
        className="speech-player-btn speech-player-close"
        onClick={stopSpeaking}
        aria-label={ELEMENTS_TEXT.stopReading}
        title={ELEMENTS_TEXT.stopReading}
      >
        <X size={16} aria-hidden="true" />
      </button>
      {voiceGroups.length > 0 && (
        <select
          className="speech-player-voice"
          value={voiceURI}
          onChange={(e) => setVoice(e.target.value)}
          aria-label={ELEMENTS_TEXT.voiceAndAccent}
          title={ELEMENTS_TEXT.voiceAndAccent}
        >
          <option value="">{ELEMENTS_TEXT.defaultVoice}</option>
          {voiceGroups.map((g) => (
            <optgroup key={g.accent} label={g.accent}>
              {g.voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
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
export default function SpeakButton({ text, label = ELEMENTS_TEXT.readAloud }) {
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
        aria-label={active ? ELEMENTS_TEXT.stopReading : label}
        title={active ? ELEMENTS_TEXT.stopReading : label}
      >
        <Volume2 size={15} strokeWidth={2} aria-hidden="true" />
      </button>
      {active && <SpeechPlayer label={label} />}
    </>
  );
}
