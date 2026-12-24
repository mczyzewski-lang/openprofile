"use client";
import { useAutoGrow } from "@/lib/useAutoGrow";
import { ArrowRight, Mic, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { searchStore } from "@/client/search-store";
import { brand } from "@/config";
import { m } from "@/i18n";

type SpeechRec = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
function speechCtor(): (new () => SpeechRec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function SearchBox({ category, placeholder, examples = true }: { category?: string; placeholder?: string; examples?: boolean } = {}) {
  const h = m.home;
  const router = useRouter();
  const [text, setText] = useState("");
  const [voice, setVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const rec = useRef<SpeechRec | null>(null);
  const [error, setError] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  useAutoGrow(ta, text, 300);
  const id = useId();

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [text]);

  function submit() {
    if (!text.trim()) {
      setError(true);
      ta.current?.focus();
      return;
    }
    searchStore.set({ query: text.trim().slice(0, 2000), explicit: category ? { category } : {}, pending: true, criteria: null, output: null, sort: "match" });
    router.push("/szukaj");
  }

  useEffect(() => {
    setVoice(Boolean(speechCtor()));
    return () => rec.current?.abort();
  }, []);

  // Dyktowanie: rozpoznawanie mowy przeglądarki, tylko po kliknięciu. Nagrania nie trafiają na nasz serwer.
  function toggleVoice() {
    if (listening) { rec.current?.stop(); return; }
    const Ctor = speechCtor();
    if (!Ctor) return;
    const r = new Ctor();
    const base = text.trim() ? `${text.trim()} ` : "";
    r.lang = brand.locale;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
      setText((base + said).slice(0, 2000));
      setError(false);
    };
    r.onerror = (e) => setVoiceNote(e.error === "not-allowed" || e.error === "service-not-allowed" ? h.voiceDenied : e.error === "aborted" || e.error === "no-speech" ? "" : h.voiceError);
    r.onend = () => { setListening(false); rec.current = null; ta.current?.focus(); };
    rec.current = r;
    setVoiceNote("");
    try { r.start(); setListening(true); } catch { setVoiceNote(h.voiceError); }
  }

  return (
    <div>
      <form
        role="search" aria-label="Wyszukiwarka specjalistów" noValidate
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        className="rounded-xl border border-line bg-surface shadow-search focus-within:border-accent/60"
      >
        <label htmlFor={id} className="sr-only">{h.label}</label>
        <textarea
          id={id} ref={ta} value={text} rows={2} maxLength={2000} placeholder={placeholder ?? h.placeholder}
          aria-invalid={error} aria-describedby={`${id}-hint ${error ? `${id}-err` : ""}`}
          onChange={(e) => { setText(e.target.value); if (error) setError(false); }}
          onKeyDown={(e) => {
            // Enter wysyła, Shift+Enter dodaje wiersz; nie wysyłamy w trakcie kompozycji IME.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); submit(); }
          }}
          className="block min-h-[116px] w-full resize-none rounded-t-xl bg-transparent px-5 pb-2 pt-5 md:min-h-[84px] text-[17px] leading-relaxed placeholder:text-faint focus:outline-none md:px-6 md:text-[18px]"
        />
        <div className="flex flex-col gap-3 border-t border-line/70 p-3 md:flex-row md:items-center md:justify-between md:pl-4">
          {voice ? (
            <button type="button" onClick={toggleVoice} aria-pressed={listening} data-testid="voice"
              className={`inline-flex min-h-11 items-center gap-2 self-start rounded-full px-3.5 text-[14.5px] font-semibold md:self-auto ${listening ? "bg-soft text-accent-strong" : "text-muted hover:bg-soft hover:text-ink"}`}>
              {listening ? <Square size={15} aria-hidden="true" className="fill-current" /> : <Mic size={17} aria-hidden="true" />}
              {listening ? h.voiceStop : h.voiceStart}
            </button>
          ) : <span className="hidden text-[13.5px] text-faint md:inline">{h.enterHint}</span>}
          <button type="submit" className="btn btn-primary btn-lg w-full md:w-auto">{h.cta} <ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </form>
      <p id={`${id}-err`} role="alert" className={`mt-3 text-[14.5px] font-semibold text-danger ${error ? "" : "hidden"}`}>
        {h.empty} <a href="#branze" className="underline">{h.emptyLink}</a>.
      </p>
      <p role="status" className={`mt-3 text-[14.5px] font-semibold ${listening ? "text-accent-strong" : "text-warn"} ${listening || voiceNote ? "" : "hidden"}`}>{listening ? h.voiceListening : voiceNote}</p>
      <p id={`${id}-hint`} className="mt-3 text-[13.5px] text-muted">{h.privacy}</p>
      {examples && <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-1 text-[14.5px]">
        <span className="mr-1 text-muted">{h.examplesLabel}</span>
        {h.examples.map((ex) => (
          <button key={ex.label} type="button" onClick={() => { setText(ex.text); setError(false); ta.current?.focus(); }}
            className="min-h-11 rounded-full px-3 font-semibold text-accent underline decoration-accent/30 underline-offset-4 hover:bg-soft hover:decoration-accent md:min-h-9">
            {ex.label}
          </button>
        ))}
      </div>}
    </div>
  );
}
