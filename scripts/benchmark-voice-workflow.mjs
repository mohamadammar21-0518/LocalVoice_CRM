import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import dotenv from 'dotenv';
const folder=resolve(import.meta.dirname,'../training/reports/voice-acceptance');
const env=dotenv.parse(await readFile(resolve(folder,'.env')));
const origin=env.APP_ORIGIN;
if(origin!=='http://127.0.0.1:3304'||env.DEMO_MODE!=='true') throw Error('Disposable voice acceptance only');
const samples=Number(process.env.BENCHMARK_SAMPLES??30);
if(!Number.isInteger(samples)||samples<3||samples>100) throw Error('Use 3–100 samples');
const audio=await readFile(resolve(folder,'demo-command.wav'));
const reference='Add a note for Maya Chen that the demo budget is approved.';
const normalize=text=>text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').trim().split(/\s+/);
function wer(text){const a=normalize(reference),b=normalize(text);let row=b.map((_,i)=>i+1);row.unshift(0);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++) next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}return row[b.length]/a.length;}
const login=await fetch(origin+'/api/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({username:env.LOCAL_ADMIN_USERNAME,password:env.LOCAL_ADMIN_PASSWORD})});
if(!login.ok)throw Error('Benchmark login failed');
const cookie=login.headers.get('set-cookie')?.split(';')[0];
const rpc=async(name,input)=>{const r=await fetch(origin+'/api/trpc/'+name,{method:'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({json:input}),signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error(name+' failed: '+r.status);return (await r.json()).result.data.json;};
await rpc('dashboard.seed',null);
const rows=[];
for(let sample=0;sample<samples;sample++){
 const row={sample};
 try{
  let start=performance.now();
  const response=await fetch(origin+'/api/voice/transcribe',{method:'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'audio/wav','X-Audio-Filename':'benchmark.wav','X-Audio-Language':'en'},body:audio,signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error('transcription failed: '+response.status);
  const result=await response.json();row.transcriptionMs=Math.round(performance.now()-start);row.transcript=result.transcript;row.wer=wer(result.transcript);row.nameExact=/\bmaya chen\b/i.test(result.transcript);row.serviceTiming=result.timing;
  // Fixed reviewed text isolates planning from recognition errors, as in UI correction.
  start=performance.now();const proposal=await rpc('voice.propose',{sessionId:result.sessionId,transcript:reference,source:'local',timezone:'Asia/Kuala_Lumpur'});
  row.proposalMs=Math.round(performance.now()-start);row.actionTypes=proposal.proposal.actions.map(action=>action.type);row.expectedAction=row.actionTypes.includes('add_note');
  await rpc('voice.reject',{sessionId:result.sessionId});row.ok=true;
 }catch(error){row.ok=false;row.error=error.message;}
 rows.push(row);console.log(JSON.stringify({sample,ok:row.ok,transcriptionMs:row.transcriptionMs,proposalMs:row.proposalMs}));
}
const summary=key=>{const values=rows.filter(row=>row.ok).map(row=>row[key]).sort((a,b)=>a-b);return{count:values.length,p50:values[Math.ceil(values.length*.5)-1]??null,p95:values[Math.ceil(values.length*.95)-1]??null};};
const successful=rows.filter(row=>row.ok);
const report={recordedAt:new Date().toISOString(),audioSha256:createHash('sha256').update(audio).digest('hex'),reference,samples,failures:rows.filter(row=>!row.ok).length,transcriptionMs:summary('transcriptionMs'),proposalMs:summary('proposalMs'),meanWER:successful.length?successful.reduce((sum,row)=>sum+row.wer,0)/successful.length:null,exactNameCount:successful.filter(row=>row.nameExact).length,expectedActionCount:successful.filter(row=>row.expectedAction).length,scope:'Repeated single synthetic English clip; not independent accuracy samples. Proposal uses fixed human-corrected reference; drafts rejected, no CRM changes confirmed. HTTP timing includes storage/DB. First request not guaranteed cold.',rows};
await writeFile(resolve(folder,'latency-accuracy.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,rows:undefined},null,2));
if(report.failures)process.exitCode=1;
