import test from 'node:test';
import assert from 'node:assert/strict';
import createEngine from '../public/wasm/dbx-engine.mjs';
import fs from 'node:fs';
import ts from 'typescript';
const source = fs.readFileSync(new URL('../src/queryLibrary.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {examples,libraryFor,sourceSamples}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('every built-in query runs against the actual browser C engine',async()=>{
 const module=await createEngine();module.FS.mkdir('/data');
 const call=input=>JSON.parse(module.ccall('dbx_request','string',['string'],[JSON.stringify(input)]));
 assert.equal(JSON.parse(module.ccall('dbx_init','string',[],[])).ok,true);
 assert.equal(call({action:'seed'}).ok,true);
 assert.equal(call({action:'seed_departments'}).ok,true);
 const execute=(sql,strategy='auto')=>call({action:'query',sql,strategy});
 for(const {schema,insert} of Object.values(sourceSamples)){assert.equal(execute(schema).ok,true);assert.equal(execute(insert).ok,true);}
 let n=0;
 for(const e of examples){
  // Commit is the alternative to rollback, so open another transaction first.
  if(e.id==='commit')assert.equal(execute('BEGIN TRANSACTION;').ok,true);
  const response=execute(e.sql,e.strategy);
  assert.equal(response.ok,e.id!=='duplicate',e.id+': '+JSON.stringify(response));
  if(e.id==='duplicate')assert.match(response.error,/duplicate/i);
  if(e.id==='skip')assert.match(response.accessPath,/Skip List/);
  if(e.id==='bplus')assert.match(response.accessPath,/B\+ Tree/);
  if(e.id==='linear')assert.match(response.accessPath,/Linear scan/);
  if(e.id==='join-hash')assert.match(response.accessPath,/Hash JOIN/);
  if(e.id==='join-nested')assert.match(response.accessPath,/Nested-loop JOIN/);
  if(e.id==='exact')assert.equal(response.rows[0][1],'Anika Patel');
  if(e.id==='txread')assert.equal(response.rows[0][2],70);
  if(e.id==='rollback')assert.equal(execute('SELECT Marks FROM VivaPractice WHERE ID = 1;').rows[0][0],78);
  n++;
 }
 assert.equal(n,examples.length);
 assert.equal(execute('SELECT COUNT(*) FROM TrainRequests;').rows[0][0],6);
 assert.equal(execute('SELECT COUNT(*) FROM ExamRooms;').rows[0][0],8);
 assert.ok(libraryFor([{name:'Tickets123',columns:[{name:'FirstSeat'}]}]).some(e=>e.sql.includes('WHERE FirstSeat = 0')));
 assert.ok(libraryFor([{name:'Seating123',columns:[{name:'Unplaced'}]}]).some(e=>e.sql.includes('WHERE Unplaced > 0')));
});
