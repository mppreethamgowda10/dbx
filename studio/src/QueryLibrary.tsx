import { useState } from 'react';
import { BookOpen, Search, Play, Code2, Plus } from 'lucide-react';
import { api, browserMode } from './api';
import { Badge, Button, Modal } from './ui';
import { libraryFor, sourceSamples, type Example } from './queryLibrary';
import type { Table, QueryResult } from './types';
import './queryLibrary.css';

export default function QueryLibrary({tables,online,busy,refresh,notify,onLoad,onRun,onClose}:{tables:Table[];online:boolean;busy:boolean;refresh:()=>Promise<void>;notify:(s:string,error?:boolean)=>void;onLoad:(e:Example)=>void;onRun:(e:Example)=>void;onClose:()=>void}){
 const [group,G]=useState('All'),[filter,F]=useState(''),[selected,S]=useState('exact'),[preparing,P]=useState(false),[setupError,E]=useState('');
 const list=libraryFor(tables),groups=['All',...new Set(list.map(e=>e.group))];
 const visible=list.filter(e=>(group==='All'||e.group===group)&&(e.title+' '+e.sql+' '+e.explain).toLowerCase().includes(filter.toLowerCase()));
 const active=visible.find(e=>e.id===selected)||visible[0];
 const exists=(name:string)=>tables.some(t=>t.name.toLowerCase()===name.toLowerCase());
 const missing=active?.requires.filter(n=>!exists(n))||[];
 const already=active?.creates&&exists(active.creates);
 async function setup(name:string){
  P(true);E('');
  try{
   if(name==='Students'||name==='Departments'){
    const r=await api<{ok:boolean;error?:string;message:string}>(name==='Students'?'seed':'lab/departments',{});
    if(!r.ok)throw Error(r.error);notify(r.message);
   } else if(name in sourceSamples){
    const {schema,insert}=sourceSamples[name as keyof typeof sourceSamples];
    if(browserMode)await api('plan/create',{schema,insert});
    else for(const sql of [schema,insert]){const r=await api<QueryResult>('query',{sql,strategy:'auto'});if(!r.ok)throw Error(r.error);}
    notify(name+' sample created. Existing tables were not replaced.');
   }
   await refresh();
  }catch(e){E((e as Error).message);}finally{P(false);}
 }
 return <Modal title="SQL query library" wide onClose={onClose}><div className="ql-wrap"><p className="ql-intro"><BookOpen size={18}/> Built-in DBX examples, ready to load and execute. Select a question from the list, read its explanation and run it in the C engine.</p>
 <div className="ql-filter"><label><Search size={16}/><input aria-label="Search SQL examples" placeholder="Search queries, e.g. range, join, train…" value={filter} onChange={e=>F(e.target.value)}/></label><select aria-label="Query category" value={group} onChange={e=>G(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</select></div>
 <div className="ql-layout"><nav aria-label="Example queries" className="ql-list"><span className="muted">{visible.length} examples</span>{visible.map(e=><button key={e.id} className={active?.id===e.id?'ql-selected':''} onClick={()=>{S(e.id);E('')}}><strong>{e.title}</strong><small>{e.group} · {e.write?'Changes data / transaction':'Read only'}</small></button>)}</nav><section className="ql-detail">{active?<><div className="row"><Badge tone={active.write?'amber':'green'}>{active.write?'WRITE / CONTROL':'READ ONLY'}</Badge><Badge>{active.strategy==='auto'?'Auto strategy':active.strategy}</Badge></div><h3>{active.title}</h3><pre className="ql-sql">{active.sql}</pre><h4>What to explain to your mentor</h4><p>{active.explain}</p>
 {missing.length>0&&<div className="ql-prereq"><strong>Required tables are missing</strong>{missing.map(name=><div key={name}><span>{name}</span>{name==='VivaPractice'?<Button onClick={()=>{G('Practice CRUD');F('');S('create')}}>Open CREATE example</Button>:<Button disabled={!online||busy||preparing} onClick={()=>setup(name)}><Plus size={14}/>Create sample</Button>}</div>)}</div>}
 {already&&<p className="muted">This table already exists. Choose the next practice example.</p>}
 {setupError&&<p role="alert" className="text-amber">{setupError}</p>}
 <div className="ql-actions"><Button disabled={busy||preparing} onClick={()=>onLoad(active)}><Code2 size={15}/>Load in editor</Button>{!active.write&&<Button variant="primary" disabled={!online||busy||preparing||missing.length>0} onClick={()=>onRun(active)}><Play size={15}/>Run example</Button>}</div>
 {active.write&&<p className="muted">Load this statement first, then run it using the editor. For UPDATE and DELETE, confirm the change. Practice CRUD writes affect only VivaPractice. Application writes explicitly change the source table.</p>}
 </>:<p>No examples match this search.</p>}</section></div>
 <p className="ql-footer">Supported DBX SQL only · STARTS WITH is DBX's prefix syntax · One statement at a time. Advanced Lab also supports MVCC, recovery and join comparisons.</p>
 </div></Modal>;
}
