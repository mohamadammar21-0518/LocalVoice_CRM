import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LiveVoiceCall from './LiveVoiceCall';

const state=vi.hoisted(()=>({micro:null as any,players:[] as any[],turn:vi.fn(),end:vi.fn(),close:vi.fn(),mute:vi.fn(),transcript:'Add a note',confidence:1}));
vi.mock('@/lib/callCapture',()=>({openCallMicrophone:vi.fn(async(options:any)=>{state.micro=options;return{close:state.close,mute:state.mute};})}));
vi.mock('./VoiceStudioTarget',()=>({default:()=>null}));
vi.mock('@/lib/trpc',()=>({trpc:{
  useUtils:()=>({client:{voice:{liveCall:{start:{mutate:async()=>({id:'call1',text:'Welcome to your CRM.'})},end:{mutate:state.end},turn:{mutate:state.turn}}}},dashboard:{get:{invalidate:vi.fn()}},contacts:{list:{invalidate:vi.fn()}},tasks:{list:{invalidate:vi.fn()}},interactions:{list:{invalidate:vi.fn()}}}),
  auth:{me:{useQuery:()=>({data:{demoMode:true}})}},hubspot:{status:{useQuery:()=>({})}},salesforce:{status:{useQuery:()=>({})}},
}}));
beforeEach(()=>{
  state.micro=null;state.players=[];state.close.mockReset();state.mute.mockReset();state.end.mockReset().mockResolvedValue({});state.turn.mockReset().mockResolvedValue({text:'Add a note to Maya.',reviewId:'review1'});state.transcript='Add a note';state.confidence=1;
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>url.includes('transcribe')?{ok:true,json:async()=>({transcript:state.transcript,confidence:state.confidence})}:{ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
  vi.stubGlobal('AudioContext',class{destination={};resume=async()=>{};close=async()=>{};decodeAudioData=async()=>({});createBufferSource(){const player={buffer:null,connect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null as any};state.players.push(player);return player;}});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
async function start(){render(<LiveVoiceCall hubspot={false} onBack={vi.fn()}/>);fireEvent.click(screen.getByRole('button',{name:'Start call'}));await waitFor(()=>expect(state.players).toHaveLength(1));}
async function say(){await act(async()=>{state.micro.onStart();state.micro.onUtterance(Promise.resolve({audio:new Blob(['audio'])}));});}
it('interrupts playback and attaches confirmation only after a complete readback',async()=>{
  await start();await say();expect(state.players[0].stop).toHaveBeenCalledOnce();
  await screen.findByText('Pending change · readback incomplete');
  await waitFor(()=>expect(state.players).toHaveLength(2));
  expect(state.turn.mock.calls[0][0].reviewedId).toBeUndefined();
  await act(async()=>state.players[1].onended());
  expect(screen.getByText('Ready for your decision')).toBeVisible();
  state.transcript='confirm change';state.turn.mockResolvedValueOnce({text:'Saved.',saved:true});await say();
  await waitFor(()=>expect(state.turn.mock.calls[1][0]).toMatchObject({text:'confirm change',reviewedId:'review1'}));
});
it('preserves the conversation after microphone loss and closes capture for reconnect',async()=>{
  await start();
  await act(async()=>state.micro.onError('Microphone disconnected. Reconnect it.'));
  expect(state.close).toHaveBeenCalledOnce();expect(state.end).toHaveBeenCalledWith({callId:'call1'});
  expect(screen.getByRole('button',{name:'Reconnect call'})).toBeVisible();expect(screen.getByText('Welcome to your CRM.')).toBeVisible();
});
it('does not present a stale review when newer speech interrupts a pending response',async()=>{
  await start();let release!:(reply:any)=>void;state.turn.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
  await say();await waitFor(()=>expect(release).toBeTypeOf('function'));
  await act(async()=>{state.micro.onStart();release({text:'Old pending change',reviewId:'old'});});
  await waitFor(()=>expect(screen.getByText('Old pending change')).toBeVisible());
  expect(screen.queryByText(/Pending change · readback incomplete/)).not.toBeInTheDocument();
});
it('changes uncertain approval into repeat instead of sending a confirmation',async()=>{
  await start();state.transcript='confirm change';state.confidence=0.4;await say();
  await waitFor(()=>expect(state.turn).toHaveBeenCalledWith(expect.objectContaining({text:'repeat',reviewedId:undefined})));
});
it('does not approve a readback that was interrupted before completion',async()=>{
  await start();await say();await screen.findByText('Pending change · readback incomplete');
  await waitFor(()=>expect(state.players).toHaveLength(2));
  state.transcript='confirm change';await say();
  await waitFor(()=>expect(state.turn.mock.calls[1][0]).toMatchObject({text:'confirm change',reviewedId:undefined}));
  expect(state.players[1].stop).toHaveBeenCalledOnce();
});
it('returns to listening when transcription contains no speech',async()=>{
  await start();state.transcript=' ';await say();
  await screen.findByText('No speech recognized · please repeat');expect(state.turn).not.toHaveBeenCalled();
});
it('accepts typed corrections through the planner but refuses typed approval controls',async()=>{
  await start();
  fireEvent.change(screen.getByLabelText('Correct a name or request'),{target:{value:'confirm change'}});
  fireEvent.click(screen.getByRole('button',{name:'Send correction'}));
  expect(state.turn).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Correct a name or request'),{target:{value:'Add a note for Maya Chen: pricing approved'}});
  fireEvent.click(screen.getByRole('button',{name:'Send correction'}));
  await waitFor(()=>expect(state.turn).toHaveBeenCalledWith(expect.objectContaining({text:'Add a note for Maya Chen: pricing approved',reviewedId:undefined})));
  expect(vi.mocked(fetch).mock.calls.filter(([url])=>String(url).includes('transcribe'))).toHaveLength(0);
});
