import { useId, useState } from "react";
import { ArrowUpRight, CalendarDays, FileText, Search } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

const plays = [
  { id: "brief", title: "Before the call", hint: "Recall the relationship", icon: Search },
  { id: "note", title: "After the conversation", hint: "Capture what matters", icon: FileText },
  { id: "followup", title: "Keep a promise", hint: "Plan the next step", icon: CalendarDays },
] as const;
type Play = typeof plays[number]["id"];

export default function VoicePlaybook({ disabled, hasDraft, onUse }: {
  disabled: boolean; hasDraft: boolean; onUse: (text: string) => void;
}) {
  const id = useId();
  const [play, setPlay] = useState<Play>("brief");
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");
  const [date, setDate] = useState("");
  const ready = name.trim() && (play === "brief" || detail.trim()) && (play !== "followup" || date);
  const phrase = !ready ? "" : play === "brief"
    ? `Show the latest conversation notes for ${name.trim()}.`
    : play === "note" ? `Add a note for ${name.trim()}: ${detail.trim()}`
    : `Create a follow-up for ${name.trim()} on ${date}: ${detail.trim()}`;

  return <details className="voice-playbook">
    <summary><span><span className="eyebrow">The relationship playbook</span><strong>Small moments. Clear next steps.</strong></span><span className="playbook-open">Build a request <ArrowUpRight size={16} aria-hidden="true" /></span></summary>
    <div className="playbook-body">
      <div className="playbook-choices" role="group" aria-label="Choose a CRM playbook">
        {plays.map(({ id: key, title, hint, icon: Icon }) => <button key={key} type="button" disabled={disabled} aria-pressed={play === key} onClick={() => setPlay(key)}><Icon size={18} aria-hidden="true" /><strong>{title}</strong><span>{hint}</span></button>)}
      </div>
      <div className="playbook-compose">
        <fieldset disabled={disabled} className="playbook-fields">
          <label htmlFor={`${id}-name`}>Who is this about?</label>
          <Input id={`${id}-name`} value={name} maxLength={160} onChange={event => setName(event.target.value)} placeholder="Contact’s full name" autoComplete="off" />
          {play !== "brief" && <><label htmlFor={`${id}-detail`}>{play === "note" ? "What should you remember?" : "What did you promise to do?"}</label><Textarea id={`${id}-detail`} value={detail} maxLength={1500} rows={3} onChange={event => setDetail(event.target.value)} placeholder={play === "note" ? "Their priorities, concerns, or the agreed outcome…" : "Send the revised proposal…"} /></>}
          {play === "followup" && <><label htmlFor={`${id}-date`}>Follow-up date</label><Input id={`${id}-date`} type="date" value={date} onChange={event => setDate(event.target.value)} /></>}
        </fieldset>
        <div className="playbook-preview"><span className="eyebrow">Your next request</span><p>{phrase || "Add the details to shape your request. You can also say it in your own words."}</p><Button type="button" disabled={disabled || !ready} onClick={() => onUse(phrase)}>{hasDraft ? "Replace transcript with request" : "Use this request"}<ArrowUpRight size={16} aria-hidden="true" /></Button><small>Fills the transcript only. Get a CRM answer, then review any proposed changes.</small></div>
      </div>
    </div>
  </details>;
}
