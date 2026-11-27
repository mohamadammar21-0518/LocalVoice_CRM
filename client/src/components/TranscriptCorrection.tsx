import { useId, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export default function TranscriptCorrection({ text, disabled, onApply }: {
  text: string; disabled: boolean; onApply: (text: string) => void;
}) {
  const id = useId();
  const [find, setFind] = useState("");
  const [replacement, setReplacement] = useState("");
  const first = find ? text.indexOf(find) : -1;
  const unique = first >= 0 && text.indexOf(find, first + find.length) === -1;
  const preview = unique ? text.slice(0, first) + replacement + text.slice(first + find.length) : "";
  if (!text.trim()) return null;
  return <details className="rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-medium">Correct a name or phrase</summary><fieldset disabled={disabled} className="mt-3 grid gap-3">
    <label htmlFor={`${id}-find`}>Exact words to replace</label><Input id={`${id}-find`} value={find} onChange={event => setFind(event.target.value)} placeholder="Copy the misheard words" maxLength={500} />
    <label htmlFor={`${id}-replacement`}>Correct wording</label><Input id={`${id}-replacement`} value={replacement} onChange={event => setReplacement(event.target.value)} maxLength={500} />
    {find && !unique && <p role="status">{first < 0 ? "Those exact words are not in the transcript." : "That phrase appears more than once. Include more surrounding words to select one occurrence."}</p>}
    {unique && <p className="whitespace-pre-wrap break-words rounded bg-muted p-3" aria-label="Corrected transcript preview">{preview}</p>}
    <Button type="button" disabled={!unique || !preview.trim() || preview === text} onClick={() => { onApply(preview); setFind(""); setReplacement(""); }}>Apply correction</Button>
    <p className="text-xs text-muted-foreground">Updates the transcript and clears the previous proposal. Prepare and review the corrected request before saving.</p>
  </fieldset></details>;
}
