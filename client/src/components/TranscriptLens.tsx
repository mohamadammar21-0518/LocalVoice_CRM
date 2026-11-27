import { useMemo } from "react";
import { ScanText } from "lucide-react";

/** Reading aid only: these matches are not a confidence or correctness score. */
export default function TranscriptLens({ text }: { text: string }) {
  const details = useMemo(() => {
    const matches = text.slice(0, 10000).matchAll(/\b(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\d[\d.,:/-]*(?:\s?(?:am|pm|%))?|(?:do not|don't|did not|didn't|cannot|can't|never|not|no|bukan|jangan|tidak)|(?:today|tomorrow|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|hari ini|esok))\b/gi);
    return [...new Set(Array.from(matches, match => match[0].toLowerCase()))].slice(0, 12);
  }, [text]);
  if (!text.trim()) return null;
  return <aside className="transcript-lens" aria-label="Transcript review aid"><div className="lens-heading"><ScanText size={17} aria-hidden="true" /><strong>Details worth a second look</strong><span>Transcript lens</span></div><p>Check names against the intended contact. {details.length ? "These phrases can change the meaning of your request:" : "Check the wording and intended action before preparing a change."}</p>{details.length > 0 && <ul aria-label="Phrases to review">{details.map(detail => <li key={detail}>{detail}</li>)}</ul>}<small>Highlights are text matches, not verified facts or a speech accuracy score.</small></aside>;
}
