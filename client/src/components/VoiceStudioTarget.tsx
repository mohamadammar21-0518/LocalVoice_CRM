import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import type { VoiceStudioTarget } from "@shared/voiceStudio";

export default function VoiceStudioTargetPicker({ value, onChange, disabled }: { value?: VoiceStudioTarget; onChange: (value?: VoiceStudioTarget) => void; disabled?: boolean }) {
  const [workspaceId, setWorkspaceId] = useState(value?.workspaceId ?? "");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { const timer = setTimeout(() => setQuery(search), 250); return () => clearTimeout(timer); }, [search]);
  const list = trpc.studio.list.useQuery();
  const workspace = trpc.studio.get.useQuery({ workspaceId }, { enabled: !!workspaceId });
  const records = trpc.studio.records.useQuery({ workspaceId, object: value?.object ?? "", search: query }, { enabled: !!value?.object && !!workspaceId });
  return <fieldset disabled={disabled} className="rounded-lg border p-3 space-y-3">
    <legend className="px-1 text-sm font-medium">CRM template voice controls</legend>
    <label className="block text-sm">Workspace <select className="ml-2" value={workspaceId} onChange={e => { setWorkspaceId(e.target.value); setSearch(""); onChange(undefined); }}><option value="">Basic contacts, notes and follow-ups</option>{list.data?.map(w => <option value={w.id} key={w.id}>{w.name}</option>)}</select></label>
    {workspaceId && <>
      <label className="block text-sm">Object <select className="ml-2" value={value?.object ?? ""} onChange={e => { setSearch(""); onChange(e.target.value ? { workspaceId, object: e.target.value } : undefined); }}><option value="">Choose an object</option>{workspace.data?.blueprint.objects.map(o => <option key={o.key} value={o.key}>{o.plural}</option>)}</select></label>
      {!value && <p role="status" className="text-sm">Choose an object to enable template voice commands. Basic CRM remains active until then.</p>}
      {value && <><label className="block text-sm">Find a record <input className="ml-2" value={search} onChange={e => { setSearch(e.target.value); onChange({ ...value, recordId: undefined }); }} placeholder="Filter by name" /></label>
        <label className="block text-sm">Record <select className="ml-2 max-w-full" value={value.recordId ?? ""} onChange={e => onChange({ ...value, recordId: e.target.value || undefined })}><option value="">Create new, or say an exact name</option>{records.data?.records.map(r => <option key={r.id} value={r.id}>{String(Object.values(r.values)[0] ?? r.id)} · {r.id.slice(0, 8)}</option>)}</select></label></>}
      {workspace.error || records.error ? <p role="alert">Records could not be loaded. Check workspace access.</p> : null}
      {workspace.data?.provider !== undefined && workspace.data.provider !== "local" && <p role="alert">This mode supports local Studio workspaces. Choose the integration mode for remote records.</p>}
    </>}
    <p className="text-xs text-muted-foreground">Create, read, edit or delete one template record. Changes stay pending until you confirm; deletion requires “confirm delete”.</p>
  </fieldset>;
}
