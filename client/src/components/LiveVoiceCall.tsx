import { useEffect, useRef, useState } from "react";
import { Phone, PhoneOff, Mic, MicOff } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { openCallMicrophone, type CallUtterance } from "@/lib/callCapture";
import { speechChunks } from "@shared/speech";
import { callControl, type CallReply } from "@shared/voiceCall";
import type { CrmSource } from "@shared/voice";
import VoiceStudioTargetPicker from "./VoiceStudioTarget";
import type { VoiceStudioTarget } from "@shared/voiceStudio";
import CallStatePanel, { type CallPhase, type CallTimings } from "./CallStatePanel";

type Line = { who: "You" | "Assistant"; text: string };
const timingLabels: Record<keyof CallTimings, string> = { transcription:'Turn detected → transcript', planning:'Request → response', firstAudio:'Response → first audio start', turnToAudio:'Turn detected → first audio start', interruption:'Playback stop command' };
export default function LiveVoiceCall({ onBack, hubspot }: { onBack: () => void; hubspot: boolean }) {
  const utils = trpc.useUtils();
  const [active, setActive] = useState(false), [connecting, setConnecting] = useState(false);
  const [muted, setMuted] = useState(false), [status, setStatus] = useState("Ready to connect");
  const [language, setLanguage] = useState<"en" | "ms">("en");
  const [source, setSource] = useState<CrmSource | "salesforce">("local");
  const [studioTarget, setStudioTarget] = useState<VoiceStudioTarget>();
  const [patientPause, setPatientPause] = useState(false);
  const account = trpc.auth.me.useQuery();
  const externalEnabled = account.data?.demoMode === false;
  const hubspotStatus = trpc.hubspot.status.useQuery(undefined, { enabled: externalEnabled, retry: false });
  const salesforceStatus = trpc.salesforce.status.useQuery(undefined, { enabled: externalEnabled, retry: false });
  const [lines, setLines] = useState<Line[]>([]), [partial, setPartial] = useState("");
  const [review, setReview] = useState<CallReply | null>(null), [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [phase, setPhase] = useState<CallPhase>("ready");
  const [readbackComplete, setReadbackComplete] = useState(false);
  const [timings, setTimings] = useState<CallTimings>({});
  const [correction, setCorrection] = useState("");
  const transcriptRef = useRef<HTMLDivElement>(null);
  const followTranscript = useRef(true);
  useEffect(() => { if (followTranscript.current && transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight; }, [lines]);
  const callId = useRef<string | null>(null);
  const life = useRef(0), utteranceNumber = useRef(0), reviewed = useRef<string | undefined>(undefined);
  const capture = useRef<Awaited<ReturnType<typeof openCallMicrophone>> | null>(null);
  const output = useRef<AudioContext | null>(null);
  const audio = useRef<{ source: AudioBufferSourceNode; finish: (played: boolean) => void } | null>(null);
  const synthesis = useRef<AbortController | null>(null), uploads = useRef<AbortController | null>(null);
  const utteranceContext = useRef<{ revision: number; reviewedId?: string }>({ revision: 0 });
  const queue = useRef<Promise<void>>(Promise.resolve()), queued = useRef(0);
  const log = (who: Line["who"], text: string) => setLines(value => [...value.slice(-39), { who, text }]);

  function interrupt() {
    const started = performance.now();
    const wasPlaying = !!audio.current;
    synthesis.current?.abort(); synthesis.current = null;
    const playing = audio.current; audio.current = null;
    if (playing) { playing.source.onended = null; try { playing.source.stop(); } catch {} playing.finish(false); }
    setReadbackComplete(false);
    if (wasPlaying) setTimings(value => ({ ...value, interruption: Math.round(performance.now() - started) }));
  }
  function hangUp() {
    life.current++; utteranceNumber.current++;
    capture.current?.close(); capture.current = null;
    uploads.current?.abort(); uploads.current = null;
    interrupt(); void output.current?.close().catch(() => {}); output.current = null;
    const id = callId.current; callId.current = null;
    if (id) void utils.client.voice.liveCall.end.mutate({ callId: id }).catch(() => {});
    reviewed.current = undefined; setReview(null); setPartial(""); setActive(false); setConnecting(false); setMuted(false); setStatus("Call ended");
    setPhase("ended");
  }
  const cleanup = useRef(hangUp); cleanup.current = hangUp;
  useEffect(() => () => cleanup.current(), []);
  useEffect(() => {
    const offline = () => { if (callId.current) { hangUp(); setError("Connection lost. Your conversation remains below. Reconnect to start a new session; pending changes are not replayed."); } };
    window.addEventListener("offline", offline);
    return () => window.removeEventListener("offline", offline);
  }, []);
  useEffect(() => {
    if (!active) return;
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [active]);

  async function speak(reply: CallReply, generation: number, revision: number, turnStarted?: number) {
    if (generation !== life.current || revision !== utteranceNumber.current) return;
    interrupt(); reviewed.current = undefined;
    const controller = new AbortController(); synthesis.current = controller;
    const valid = () => !controller.signal.aborted && generation === life.current && revision === utteranceNumber.current;
    const voiceStarted = performance.now();
    setPhase("synthesizing"); setStatus("Preparing voice · microphone is listening");
    try {
      // Synthesize a short opening first, then prefetch larger remaining chunks.
      const opening = speechChunks(reply.text, 90)[0];
      const chunks = opening ? [opening, ...speechChunks(reply.text.trim().slice(opening.length), 230)] : [];
      const fetchChunk = async (text: string) => {
        const result = await fetch("/api/voice/tts", { method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, language }) });
        if (!result.ok) throw new Error("Voice playback unavailable. Your call transcript is still visible.");
        return result.arrayBuffer();
      };
      let next = chunks.length ? fetchChunk(chunks[0]) : null;
      for (let index = 0; index < chunks.length; index++) {
        const bytes = await next!;
        if (!valid() || !output.current) return;
        next = index + 1 < chunks.length ? fetchChunk(chunks[index + 1]) : null;
        void next?.catch(() => {});
        const decoded = await output.current.decodeAudioData(bytes);
        if (!valid() || !output.current) return;
        await output.current.resume();
        if (!valid() || !output.current) return;
        const player = output.current.createBufferSource(); player.buffer = decoded; player.connect(output.current.destination);
        const completed = await new Promise<boolean>(resolve => {
          audio.current = { source: player, finish: resolve };
          player.onended = () => { audio.current = null; resolve(true); };
          player.start();
          setPhase("speaking"); setStatus("Assistant speaking · you can interrupt");
          if (index === 0) setTimings(value => ({ ...value, firstAudio: Math.round(performance.now() - voiceStarted), ...(turnStarted !== undefined ? { turnToAudio: Math.round(performance.now() - turnStarted) } : {}) }));
        });
        if (!completed || !valid()) return;
      }
      if (valid()) {
        reviewed.current = reply.reviewId;
        setReadbackComplete(!!reply.reviewId); setPhase(reply.reviewId ? "review" : "listening");
        setStatus(reply.reviewId ? "Listening · say confirm change, cancel change, or a correction" : "Listening · ask your next question");
        if (reply.end) hangUp();
      }
    } catch (e) {
      if (valid()) { setError((e as Error).message); setPhase("listening"); setStatus("Listening · say repeat to retry playback"); }
    }
  }

  function acceptUtterance(pending: Promise<CallUtterance>, generation: number, typedCorrection = false) {
    const detectedEnd = performance.now();
    const info = { ...utteranceContext.current };
    if (++queued.current > 4) {
      queued.current--; setError("The call is catching up. Please pause and repeat your latest request after the response.");
      void pending.then(segment => { if (segment.live) return fetch(`/api/voice/live/${segment.live.id}`, { method: "DELETE" }); }).catch(() => {});
      return;
    }
    queue.current = queue.current.then(async () => {
      try {
        const segment = await pending;
        const id = callId.current;
        if (generation !== life.current || !id) return;
        if (info.revision === utteranceNumber.current) { setPhase(typedCorrection ? "planning" : "transcribing"); setStatus(typedCorrection ? "Reading your correction…" : "Transcribing · microphone is listening"); }
        let data: { transcript?: string; confidence?: number; error?: string };
        if (typedCorrection && segment.text !== undefined) data = { transcript: segment.text };
        else {
        const response = await fetch("/api/voice/transcribe", {
          method: "POST", signal: AbortSignal.any([uploads.current!.signal, AbortSignal.timeout(60000)]),
          headers: { "Content-Type": "audio/wav", "X-Audio-Filename": "call.wav", "X-Audio-Language": language,
            ...(segment.live ? { "X-Live-Id": segment.live.id, "X-Live-Count": String(segment.live.count) } : {}) }, body: segment.audio,
        });
        data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "I couldn't hear that. Please repeat your request.");
        }
        if (generation !== life.current || !callId.current) return;
        const text = String(data.transcript ?? "").trim();
        if (!text) { if (info.revision === utteranceNumber.current) { setPhase("listening"); setStatus("No speech recognized · please repeat"); } return; }
        if (info.revision === utteranceNumber.current) { setTimings(typedCorrection ? {} : { transcription: Math.round(performance.now() - detectedEnd) }); setPhase("planning"); setStatus("Preparing your CRM response · microphone is listening"); }
        log("You", text); if (info.revision === utteranceNumber.current) setPartial("");
        // Low-confidence recognition can trigger a repeat, never an approval.
        const uncertainApproval = ["confirm", "confirmDelete"].includes(callControl(text) ?? "") && typeof data.confidence === "number" && data.confidence < 0.8;
        const planningStarted = performance.now();
        const reply = await utils.client.voice.liveCall.turn.mutate({ callId: id, requestId: crypto.randomUUID(),
          text: uncertainApproval ? "repeat" : text, reviewedId: uncertainApproval ? undefined : info.reviewedId });
        if (generation !== life.current) return;
        if (info.revision === utteranceNumber.current) { setReview(reply.reviewId ? reply : null); setTimings(value => ({ ...value, planning: Math.round(performance.now() - planningStarted) })); }
        log("Assistant", reply.text);
        if (reply.saved) void Promise.all([utils.dashboard.get.invalidate(), utils.contacts.list.invalidate(), utils.tasks.list.invalidate(), utils.interactions.list.invalidate()]);
        // Let later speech interrupt audio, but serialize CRM turns so none overlap.
        void speak(reply, generation, info.revision, typedCorrection ? undefined : detectedEnd);
      } catch (e) {
        if (generation === life.current && info.revision === utteranceNumber.current) { setError((e as Error).message); setPhase("listening"); setStatus("Listening · please repeat or clarify"); }
      } finally { if (generation === life.current) queued.current--; }
    });
  }

  async function start() {
    if (connecting || active) return;
    const generation = ++life.current;
    setConnecting(true); setError(""); setTimings({}); setPhase("connecting"); setSeconds(0); setStatus("Connecting your microphone…");
    queue.current = Promise.resolve(); queued.current = 0; uploads.current = new AbortController();
    try {
      const context = new AudioContext(); output.current = context; await context.resume();
      const session = await utils.client.voice.liveCall.start.mutate({ source, language, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kuala_Lumpur", ...(source === "local" ? { studioTarget } : {}) });
      if (generation !== life.current) { void utils.client.voice.liveCall.end.mutate({ callId: session.id }).catch(() => {}); return; }
      callId.current = session.id;
      const microphone = await openCallMicrophone({ language, patientPause,
        onStart() {
          if (generation !== life.current) return;
          const revision = ++utteranceNumber.current;
          utteranceContext.current = { revision, reviewedId: reviewed.current };
          reviewed.current = undefined; interrupt(); setPartial(""); setError(""); setPhase("listening"); setStatus("Listening to you…");
        },
        onPartial(text) { if (generation === life.current) setPartial(text); },
        onUtterance(pending) { acceptUtterance(pending, generation); },
        onError(message) { if (generation === life.current) { if (/disconnected/i.test(message)) hangUp(); setError(message); } },
      });
      if (generation !== life.current) { microphone.close(); return; }
      capture.current = microphone; setActive(true); setConnecting(false);
      log("Assistant", session.text); void speak(session, generation, utteranceNumber.current);
    } catch (e) { if (generation === life.current) { hangUp(); setError((e as Error).message || "Microphone permission is required."); } }
  }

  return <div className="content-stack">
    <div className="filter-row"><div><p className="eyebrow">Live call · optional</p><h2 className="view-title">Talk to your CRM</h2><p className="text-sm text-muted-foreground">One connection. Speak, ask follow-up questions, or interrupt an answer.</p></div><Button variant="outline" disabled={active || connecting} onClick={onBack}>Back to dictation</Button></div>
    <section className="surface-card rounded-2xl border p-6 space-y-5 live-call-card">
      <CallStatePanel phase={phase} muted={muted} status={status} seconds={seconds} active={active} />
      <details className="call-setup" open={!active && !connecting}><summary>Call setup · language, CRM and speaking pace</summary>
      <label className="block text-sm"><input type="checkbox" checked={patientPause} disabled={active || connecting} onChange={e => setPatientPause(e.target.checked)} /> Give me more time between words (1.5-second pause)</label>
      {source === "local" && <VoiceStudioTargetPicker value={studioTarget} onChange={setStudioTarget} disabled={active || connecting} />}
      <div className="flex flex-wrap gap-4">
        <label>Language <select className="ml-2 rounded border bg-background p-2" value={language} disabled={active || connecting} onChange={e => setLanguage(e.target.value as "en" | "ms")}><option value="en">English</option><option value="ms">Bahasa Melayu</option></select></label>
        <label>CRM for this call <select className="ml-2 rounded border bg-background p-2" value={source} disabled={active || connecting} onChange={e => setSource(e.target.value as typeof source)}><option value="local">Local CRM</option>{externalEnabled && <><option value="hubspot" disabled={!hubspotStatus.data?.connected}>HubSpot — live records{!hubspotStatus.data?.connected ? " (connect first)" : ""}</option><option value="salesforce" disabled={!salesforceStatus.data?.connected}>Salesforce — live records{!salesforceStatus.data?.connected ? " (connect first)" : ""}</option>{hubspot && <option value="both">Local + imported HubSpot contacts</option>}</>}</select></label>
      </div>
      </details>
      <div className="flex gap-3">{!active && !connecting ? <Button onClick={() => void start()}><Phone className="h-4 w-4" />{lines.length ? "Reconnect call" : "Start call"}</Button> : <>
        <Button variant="destructive" onClick={hangUp}><PhoneOff className="h-4 w-4" />End call</Button>
        <Button variant="outline" disabled={connecting} onClick={() => { const value = !muted; setMuted(value); capture.current?.mute(value); if (value) { interrupt(); reviewed.current = undefined; setPartial(""); setPhase("listening"); setStatus("Microphone muted · unmute to continue"); } else { setPhase(audio.current ? "speaking" : reviewed.current ? "review" : "listening"); setStatus(audio.current ? "Assistant speaking · you can interrupt" : reviewed.current ? "Listening · confirm or cancel the reviewed change" : "Listening · say repeat if a readback was interrupted"); } }}>{muted ? <Mic /> : <MicOff />}{muted ? "Unmute" : "Mute"}</Button>
      </>}</div>
      <p className="text-sm text-muted-foreground">Use headphones for reliable interruption. Pause briefly to finish a request. Say “repeat”, “cancel change”, or “end call”. Approve only after the complete change has been read aloud: “confirm change”.</p>
      <p className="text-xs text-muted-foreground">Ask general questions during a call, or work with your CRM. General answers come from your local model and cannot verify live news, weather or prices. Basic local calls read contacts, notes and follow-ups and prepare notes or follow-ups. Select a local Studio workspace and object above to create, read, edit or delete template records. Choose HubSpot or Salesforce for live CRM record reads, creates, edits and deletions, subject to account permissions. Changes require a spoken readback and confirmation; deletions require “confirm delete”. HubSpot deletion archives the record. Call recordings follow your existing recording storage settings.</p>
      {error && <div role="alert" className="rounded border border-amber-300 p-3 text-sm"><p>{error}</p>{active && <p className="mt-2">If the connection is stuck, end the call and reconnect. Your visible conversation is preserved; pending changes are not automatically replayed.</p>}</div>}
      {review && <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-slate-900"><strong>{readbackComplete ? "Ready for your decision" : "Pending change · readback incomplete"}</strong><p className="whitespace-pre-wrap my-2">{review.text}</p><p>{readbackComplete ? "Say confirm change, or confirm delete for deletion. Say cancel change to discard." : "Wait for the complete readback before confirming. If interrupted or muted, say repeat first."}</p></div>}
    </section>
    <section className="surface-card rounded-2xl border p-5 space-y-4 call-transcript" aria-label="Call transcript"><h3 className="font-semibold">Conversation</h3>
      <form className="call-correction" onSubmit={event => {
        event.preventDefault(); const text = correction.trim();
        if (!active || !text) return;
        if (callControl(text)) { setError("Use spoken controls after the complete readback. This field is for request corrections."); return; }
        const revision = ++utteranceNumber.current;
        utteranceContext.current = { revision }; reviewed.current = undefined; interrupt(); setReview(null); setPartial(""); setError("");
        acceptUtterance(Promise.resolve({ audio: new Blob(), text }), life.current, true); setCorrection("");
      }}><label htmlFor="call-correction">Correct a name or request</label><div className="flex flex-wrap gap-2"><Input id="call-correction" value={correction} maxLength={4000} disabled={!active} placeholder="Actually, add the note for Maya Chen…" onChange={event => setCorrection(event.target.value)} /><Button type="submit" disabled={!active || !correction.trim()}>Send correction</Button></div><small>Starts a revised request. Any change still needs a complete readback and explicit confirmation.</small></form>
      {lines.length === 0 && <p className="text-muted-foreground">Try: “Find Maya Chen”, then “Read her open follow-ups”.</p>}
      <div ref={transcriptRef} onScroll={event => { const element = event.currentTarget; followTranscript.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80; }} className="call-conversation-lines" role="log" aria-label="Conversation messages" aria-live="polite">{lines.map((line, index) => <div key={index} className={line.who === "You" ? "ml-8 rounded-lg bg-primary/10 p-3" : "mr-8 rounded-lg bg-muted p-3"}><p className="text-xs font-semibold mb-1">{line.who}</p><p className="text-sm whitespace-pre-wrap">{line.text}</p></div>)}</div>
      {partial && <p className="text-sm italic text-muted-foreground">You: {partial}…</p>}
      <details className="call-timing"><summary>Latest turn timing</summary><dl>{Object.entries(timings).map(([key,value]) => <div key={key}><dt>{timingLabels[key as keyof CallTimings]}</dt><dd>{value} ms</dd></div>)}</dl><p>Local browser measurements. Turn detection includes the silence threshold. Audio start is a browser scheduling measurement, not measured speaker output. These are individual samples, not p50/p95.</p></details>
    </section>
  </div>;
}
