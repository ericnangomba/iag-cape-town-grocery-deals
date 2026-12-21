import {config,connect} from './auth.ts';
import {CATEGORIES,EMPTY,LOYALTY,isDay,localDay,restore} from '../src/lib/household.ts';
import type {Household} from '../src/lib/household.ts';

const methods:Record<string,string> = {
 '/api/auth/sign-up/email':'POST','/api/auth/sign-in/email':'POST','/api/auth/sign-out':'POST','/api/auth/verify-email':'GET',
 '/api/auth/send-verification-email':'POST','/api/auth/request-password-reset':'POST','/api/auth/reset-password':'POST',
};
const limit=600_000;
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
async function readBody(request:Request,max:number) {
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error('Incorrect content type');
 if(Number(request.headers.get('content-length'))>max||!request.body)throw Error('Bad body size');
 const reader=request.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,result='';
 try{for(;;){const c=await reader.read();if(c.done)break;size+=c.value.length;if(size>max){await reader.cancel();throw Error('Bad body size');}result+=decoder.decode(c.value,{stream:true});}return JSON.parse(result+decoder.decode());}finally{reader.releaseLock();}
}
export function checkedState(v:unknown):Partial<Household>{
 if(!v||typeof v!=='object')throw Error();
 const h=v as Household;
 if(!Number.isSafeInteger(h.budget)||!Array.isArray(h.cards)||h.cards.some(c=>!(LOYALTY as readonly string[]).includes(c))||
 !Array.isArray(h.usual)||h.usual.some(c=>!CATEGORIES.includes(c))||!Array.isArray(h.purchases)||h.purchases.some(p=>!p||!isDay(p.date)||p.date>localDay()))throw Error();
 const normalized=restore(h);
 if(normalized.purchases.length!==h.purchases.length||(h.watch!==undefined&&(!Array.isArray(h.watch)||normalized.watch.length!==h.watch.length))||normalized.budget!==h.budget)throw Error();
 for(const key of ['basket','monthlyItems'] as const){
  if(h[key]===undefined){delete (normalized as Partial<Household>)[key];continue;}
  if(!Array.isArray(h[key])||normalized[key].length!==h[key].length)throw Error();
 }
 if(h.monthlyLimits===undefined)delete (normalized as Partial<Household>).monthlyLimits;
 else if(!h.monthlyLimits||typeof h.monthlyLimits!=='object'||Array.isArray(h.monthlyLimits)||
  Object.keys(normalized.monthlyLimits).length!==Object.keys(h.monthlyLimits).length)throw Error();
 return normalized;
}

export function createHandler(ctx:ReturnType<typeof connect>,origin:string){
 return async function handler(request:Request):Promise<Response>{
  const incoming=new URL(request.url);
  const pathname=incoming.pathname;
  const resetLink=/^\/api\/auth\/reset-password\/[A-Za-z0-9_-]{1,180}$/.test(pathname);
  const allowed=methods[pathname]??(resetLink?'GET':undefined);
  if(!allowed&&pathname!=='/api/household')return json({error:'Not found'},404);
  const method=request.method;
  if(pathname==='/api/household'?!['GET','PUT'].includes(method):method!==allowed)return json({error:'Method not allowed'},405);
  if(!['GET','HEAD'].includes(method)&&request.headers.get('origin')!==origin)return json({error:'Request origin not allowed'},403);
  try{
   if(allowed){
    const u=new URL(pathname,origin);u.search=incoming.search;
    if(resetLink)u.searchParams.set('callbackURL',origin+'/?account=reset');
    const headers=new Headers(request.headers);headers.delete('host');headers.delete('content-length');
    let body: string|undefined;
    if(method==='POST'){
     let parsed:Record<string,unknown>;
     try{const v=await readBody(request,12_000);if(!v||Array.isArray(v)||typeof v!=='object')throw Error();parsed=v;}catch{return json({error:'Invalid request'},400);}
     // Auth emails and redirects always return to this app, not a client-supplied destination.
     if(pathname==='/api/auth/request-password-reset')parsed.redirectTo=origin+'/?account=reset';
     if(['/api/auth/sign-up/email','/api/auth/send-verification-email'].includes(pathname))parsed.callbackURL=origin+'/?account=signin';
     body=JSON.stringify(parsed);
    }
    const response=await ctx.auth.handler(new Request(u,{method,headers,body}));
    const h=new Headers(response.headers);
    h.set('Cache-Control','private, no-store');h.set('Referrer-Policy','no-referrer');
    return new Response(response.body,{status:response.status,headers:h});
   }
   const session=await ctx.auth.api.getSession({headers:request.headers,query:{disableCookieCache:true}});
   if(!session?.user.emailVerified)return json({error:'Sign in with a verified email to access your household'},401);
   const owner=session.user.id;
   if(method==='GET'){
    const {rows}=await ctx.pool.query('SELECT household, revision FROM iag_household WHERE user_id=$1',[owner]);
    return json(rows[0]??{household:EMPTY,revision:0});
   }
   let version:number,state:Partial<Household>;
   try{
    const body=await readBody(request,limit);
    if(!Number.isSafeInteger(body?.revision)||body.revision<0||body.revision>2000000000)throw Error();
    version=body.revision;state=checkedState(body.household);
   }catch{return json({error:'Check your household entries and try again'},400);}
   const result=version===0
     ? await ctx.pool.query('INSERT INTO iag_household(user_id,household,revision) VALUES($1,$2::jsonb,1) ON CONFLICT DO NOTHING RETURNING revision',[owner,JSON.stringify({...EMPTY,...state})])
     : await ctx.pool.query('UPDATE iag_household SET household=household || $2::jsonb, revision=revision+1, updated_at=now() WHERE user_id=$1 AND revision=$3 RETURNING revision',[owner,JSON.stringify(state),version]);
   return result.rows[0]?json(result.rows[0]):json({error:'Your household changed on another device. Download your draft before reloading if needed.'},409);
  }catch{
   console.error('Account service request failed');
   return json({error:'Household service unavailable. Guest comparison is still open.'},503);
  }
 };
}
let handler:ReturnType<typeof createHandler>|undefined;
export async function accountFetch(request:Request){
 try{if(!handler){const s=config();handler=createHandler(connect(s),s.origin);}return await handler(request);}
 catch{return json({error:'Account service is unavailable. Guest comparison is still open.'},503);}
}
