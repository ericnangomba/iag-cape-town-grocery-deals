import assert from 'node:assert/strict';
import {config,connect} from './auth.ts';
import {createHandler} from './handler.ts';
import {migrate} from './migrate.ts';
import {EMPTY} from '../src/lib/household.ts';
const origin='http://127.0.0.1:4157';
const testURL=process.env.IAG_TEST_DATABASE_URL;
if(!testURL||!['127.0.0.1','localhost'].includes(new URL(testURL).hostname)||new URL(testURL).pathname!=='/iag_accounts_test')throw Error('Set IAG_TEST_DATABASE_URL to a disposable local iag_accounts_test database');
const setting=config({DATABASE_URL:testURL,BETTER_AUTH_URL:origin,BETTER_AUTH_SECRET:'throwaway-integration-test-key-for-local-authentication-only'});
const mail: {to:string;subject:string;link?:string}[]=[];
const c=connect(setting,async message=>{mail.push(message);});
const handler=createHandler(c,origin);
type Browser={cookies:Map<string,string>};
const A:Browser={cookies:new Map()},B:Browser={cookies:new Map()};
async function req(path:string,method='GET',body?:unknown,client?:Browser,from=origin){
 const h=new Headers({'x-iag-client-ip':'127.0.0.1'});
 if(method!=='GET')h.set('Origin',from);
 if(body!==undefined)h.set('Content-Type','application/json');
 if(client?.cookies.size)h.set('Cookie',[...client.cookies].map(([k,v])=>k+'='+v).join('; '));
 const r=await handler(new Request(new URL(path,origin),{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)}));
 for(const line of r.headers.getSetCookie()){
  const [k,v]=line.split(';')[0].split('=',2); if(v)client?.cookies.set(k,v);else client?.cookies.delete(k);
 }
 return {r,body:r.headers.get('content-type')?.includes('json')? await r.json().catch(()=>null):null};
}
const password='test-only-good-password-71', next='test-only-new-password-92';
async function signup(email:string,client:Browser){
 assert.equal((await req('/api/auth/sign-up/email','POST',{name:'Household',email,password},client)).r.status,200);
 assert.equal((await req('/api/auth/sign-in/email','POST',{email,password},client)).r.status,403);
 assert.equal((await req('/api/household','GET',undefined,client)).r.status,401);
 const link=mail.find(m=>m.to===email)?.link; assert(link);
 const original=new URL(link);assert.equal(original.origin,origin);
 assert([200,302,303].includes((await req(original.href,'GET',undefined,client)).r.status));
 assert.equal((await req('/api/auth/sign-in/email','POST',{email,password},client)).r.status,200);
}
try{
 await migrate(c);await migrate(c);
 assert.equal((await req('/api/household')).r.status,401);
 assert.equal((await req('/api/auth/sign-up/email','POST',{email:'x@example.test'},undefined,'https://foreign.example.test')).r.status,403);
 await signup('household-a@example.test',A);
 await signup('household-b@example.test',B);
 assert.equal((await req('/api/household','GET',undefined,A)).body.revision,0);
 const first={...EMPTY,budget:123400,usual:['Rice'],cards:['SPAR Rewards'],
  basket:[{id:'sample-spar',shop:'SPAR',title:'Rice',size:'2 kg',quantity:2}],
  monthlyItems:[{id:'monthly-rice',label:'Rice',quantity:3,estimate:5999,pack:{title:'Rice',size:'2 kg'}}],
  monthlyLimits:{'2026-12':100000,'2027-01':120000}};
 const reply=await req('/api/household','PUT',{revision:0,household:first,owner:'not-trusted'},A);
 assert.deepEqual(reply.body,{revision:1});
 assert.equal(reply.r.headers.get('cache-control'),'private, no-store');
 assert.deepEqual((await req('/api/household','GET',undefined,A)).body.household,first);
 assert.deepEqual((await req('/api/household','GET',undefined,B)).body.household,EMPTY);
 assert.equal((await req('/api/household','PUT',{revision:0,household:first},A)).r.status,409);
 assert.equal((await req('/api/household','PUT',{revision:1,household:{...first,budget:-1}},A)).r.status,400);
 for(const bad of [
  {...first,cards:['Unknown']},
  {...first,basket:[{...first.basket[0],quantity:0}]},
  {...first,monthlyItems:[{...first.monthlyItems[0],estimate:-1}]},
  {...first,monthlyLimits:{'2026-13':1000}},
 ])assert.equal((await req('/api/household','PUT',{revision:1,household:bad},A)).r.status,400);
 const {basket,monthlyItems,monthlyLimits,...legacy}=first;
 assert.equal((await req('/api/household','PUT',{revision:1,household:legacy},A)).r.status,200);
 assert.deepEqual((await req('/api/household','GET',undefined,A)).body.household,first);
 assert.equal((await req('/api/auth/request-password-reset','POST',{email:'household-a@example.test'},A)).r.status,200);
 const reset=mail.find(m=>m.to==='household-a@example.test'&&m.subject.includes('Reset'))?.link; assert(reset);
 const resetLink=await req(reset,'GET',undefined,A);
 assert([302,303].includes(resetLink.r.status));
 const redirect=new URL(resetLink.r.headers.get('location')!);assert.equal(redirect.origin,origin);
 const token=redirect.searchParams.get('token');assert(token);
 assert.equal((await req('/api/auth/reset-password','POST',{token,newPassword:next},A)).r.status,200);
 assert.equal((await req('/api/household','GET',undefined,A)).r.status,401);
 assert.notEqual((await req('/api/auth/sign-in/email','POST',{email:'household-a@example.test',password},A)).r.status,200);
 assert.equal((await req('/api/auth/sign-in/email','POST',{email:'household-a@example.test',password:next},A)).r.status,200);
 assert.deepEqual((await req('/api/household','GET',undefined,A)).body.household,first);
 assert.equal((await req('/api/auth/sign-out','POST',{},A)).r.status,200);
 assert.equal((await req('/api/household','GET',undefined,A)).r.status,401);
 console.log('PASS: PostgreSQL migrations, email verification, guest boundary, private per-account persistence, stale-write rejection, reset and session revocation.');
}finally{await c.pool.end();}
