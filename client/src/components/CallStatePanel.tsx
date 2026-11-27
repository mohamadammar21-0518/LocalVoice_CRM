import { Headphones } from 'lucide-react';
export type CallPhase = 'ready' | 'connecting' | 'listening' | 'transcribing' | 'planning' | 'synthesizing' | 'speaking' | 'review' | 'ended';
export type CallTimings = { transcription?: number; planning?: number; firstAudio?: number; turnToAudio?: number; interruption?: number };
const labels: Record<CallPhase,string> = { ready:'Ready to connect',connecting:'Connecting',listening:'Listening',transcribing:'Transcribing',planning:'Preparing your response',synthesizing:'Preparing voice',speaking:'Speaking',review:'Awaiting confirmation',ended:'Call ended' };
export default function CallStatePanel({ phase, muted, status, seconds, active }: {phase:CallPhase;muted:boolean;status:string;seconds:number;active:boolean}) {
  return <div className="call-state-panel" data-phase={phase}><div className="call-state-orb" aria-hidden="true"><Headphones size={32} /></div><div><p className="eyebrow">{muted ? 'Microphone muted' : labels[phase]}</p><p role="status" className="call-state-message">{status}</p><small>{active ? `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')} · microphone connected` : 'Changes always require a reviewed confirmation.'}</small></div></div>;
}
