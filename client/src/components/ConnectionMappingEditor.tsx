import { z } from "zod";
import type { Blueprint } from "@shared/crm";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

const draftSchema = z.record(z.string(), z.object({ remoteObject: z.string(), fields: z.record(z.string(), z.string()) }));

export default function ConnectionMappingEditor({ blueprint, value, disabled, onChange }: {
  blueprint: Blueprint; value: string; disabled: boolean; onChange: (value: string) => void;
}) {
  let draft: z.infer<typeof draftSchema>;
  try { draft = draftSchema.parse(JSON.parse(value)); }
  catch { return <p role="alert">The advanced JSON is not a mapping object. Correct it below before using the guided editor.</p>; }
  const update = (key: string, remoteObject: string, fields: Record<string, string>) => onChange(JSON.stringify({ ...draft, [key]: { remoteObject, fields } }, null, 2));
  return <div className="connection-mapping-list">{blueprint.objects.map(object => {
    const mapping = draft[object.key];
    return <details className="connection-object" key={object.key}>
      <summary><strong>{object.plural}</strong><span>{mapping ? `→ ${mapping.remoteObject || "Choose remote object"}` : "Not mapped"}</span></summary>
      <fieldset disabled={disabled} className="studio-stack">
        <label>Remote object for {object.plural}<Input value={mapping?.remoteObject ?? ""} placeholder="Exact API object name" onChange={event => update(object.key, event.target.value, mapping?.fields ?? {})} /></label>
        <p className="text-xs text-muted-foreground">Use schema inspection to find API names. Blank fields are left unmapped.</p>
        {object.fields.map(field => <label className="connection-field" key={field.key}><span>{field.label}<small>{field.type}{field.required ? " · required locally" : ""}</small></span><Input aria-label={`${object.plural}: ${field.label} remote field`} value={mapping?.fields[field.key] ?? ""} placeholder="Remote field API name" onChange={event => {
          const fields = { ...mapping?.fields }; const name = event.target.value;
          if (name) fields[field.key] = name; else delete fields[field.key];
          update(object.key, mapping?.remoteObject ?? "", fields);
        }} /></label>)}
        {mapping && <Button type="button" variant="outline" onClick={() => { const next = { ...draft }; delete next[object.key]; onChange(JSON.stringify(next, null, 2)); }}>Clear {object.plural} mapping</Button>}
      </fieldset>
    </details>;
  })}</div>;
}
