import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "./ui/button";

export default function VoiceWording({ transcript, disabled, onApply }: { transcript: string; disabled: boolean; onApply: (text: string) => void }) {
  const [draft, setDraft] = useState<{ original: string; suggestion: string }>();
  const mutation = trpc.voice.suggestWording.useMutation();
  const current = draft?.original === transcript ? draft : undefined;
  return <div className="space-y-2">
    <Button variant="ghost" size="sm" disabled={disabled || !transcript.trim() || transcript.length > 4000 || mutation.isPending} onClick={async () => {
      const original = transcript;
      try { const result = await mutation.mutateAsync({ transcript: original }); setDraft({ original, suggestion: result.suggestion }); } catch { /* Error shown below. */ }
    }}>{mutation.isPending ? "Checking wording…" : "Suggest clearer wording"}</Button>
    {mutation.error && <p role="alert" className="text-sm">Wording suggestions are unavailable. You can edit the transcript directly.</p>}
    {current && <div className="rounded-lg border p-3 text-sm space-y-2"><strong>Review suggested wording</strong><p>{current.suggestion}</p><p className="text-xs text-muted-foreground">Compare with your transcript above. Check names, numbers, dates and anything you said not to do.</p><Button size="sm" disabled={disabled} onClick={() => { onApply(current.suggestion); setDraft(undefined); }}>Use this wording</Button><Button variant="ghost" size="sm" onClick={() => setDraft(undefined)}>Keep original</Button></div>}
  </div>;
}
