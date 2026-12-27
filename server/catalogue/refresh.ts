import {localDay} from '../../src/lib/household.ts';
import type {Offer} from '../../src/lib/household.ts';
import {SOURCES,MAKRO_DOCUMENT,discover,publicRead,SourceError,digest} from './sources.ts';
import type {Source,Fetcher} from './sources.ts';
import {approvedFeed} from './feed.ts';
import {parseMakroPdf} from './makro.ts';
import {store,key,expired,checkedState,retainEditions} from './state.ts';
import type {State} from './state.ts';
export async function inspect(source:Source,prior:State|null,now:string,fetcher:Fetcher=fetch):Promise<State>{
 const day=localDay(new Date(now));
 const initial:State={shop:source.shop,checkedAt:now,state:'review',detail:'No verified structured prices found',candidates:[],publishedAt:prior?.publishedAt??null,offers:(prior?.offers??[]).filter(o=>!expired(o,day)),evidence:prior?.evidence};
 // A licensed exact data feed can publish for any of the six retailers.
 try {
  const feed=await approvedFeed(source,now,fetcher);
  if(feed){return {...initial,state:'verified',detail:'Authorized structured feed accepted',publishedAt:now,offers:retainEditions(initial.offers,feed.offers,day),evidence:{url:source.index,sha256:feed.sha256}};}
 }catch{initial.detail='Authorized feed rejected or unavailable';initial.state='review';return initial;}
 // Independent retailer state. Access denial is a pause, not evidence of a sale.
 try{initial.candidates=await discover(source,fetcher);}
 catch(e){initial.state='unavailable';initial.detail=e instanceof SourceError?e.code:'source_unavailable';}
 if(source.shop!=='Makro'||['access_blocked','robots_disallowed','robots_unavailable','crawl_delay_review'].includes(initial.detail))return initial;
 // A first-party PDF adapter. Only run the reviewed Makro template; new
 // discovered More4Less PDFs must satisfy the same text/geometry/terms guards.
 const candidates=[...initial.candidates.filter(u=>/m4l|more.?4.?less/i.test(u)),MAKRO_DOCUMENT].slice(0,1);
 let verified:Offer[]=[];let evidence:State['evidence'];
 for(const uri of [...new Set(candidates)]){
  try{
   const r=await publicRead(uri,source.domain,18_000_000,fetcher,7000);
   if(!r.contentType.includes('pdf')||r.body.subarray(0,5).toString()!=='%PDF-')throw Error('not PDF');
   const hash=digest(r.body);
   const result=await parseMakroPdf(r.body,uri,day);
   verified.push(...result);evidence={url:uri,sha256:hash};
   break;
  }catch(e){initial.detail=e instanceof SourceError?e.code:'unrecognised PDF or expired period';}
 }
 if(verified.length){
  try{initial.offers=retainEditions(initial.offers,verified,day);}
  catch{initial.state='review';initial.detail='Edition conflict or retention limit; previous dated offers retained';return initial;}
  initial.evidence=evidence;initial.publishedAt=now;initial.state='verified';initial.detail='Exact supported PDF cells accepted';
 }else {if(initial.detail==='access_blocked'){initial.state='unavailable';}else{initial.state='review';initial.detail='No current verified PDF cells; previous dated offers retained';}}
 return initial;
}
export async function refreshAll(now=new Date().toISOString()){
 const db=store();
 const result=await Promise.allSettled(SOURCES.map(async source=>{
  const k=key(source.shop);const prior=await db.getWithMetadata(k,{type:'json'});
  const previous=prior?checkedState(prior.data,source.shop):null;
  // Back off automatically for 24h after an explicit access block.
  if(previous?.detail==='access_blocked'&&Date.parse(now)-Date.parse(previous.checkedAt)<86400000)return {shop:source.shop,state:'paused'};
  const next=await inspect(source,previous,now);
  const options=prior?{onlyIfMatch:prior.etag}:{onlyIfNew:true};
  const written=await db.setJSON(k,next,options);
  if(!written.modified)throw Error('Concurrent run changed the snapshot');
  return {shop:source.shop,state:next.state,offers:next.offers.length,candidates:next.candidates.length};
 }));
 return result.map((r,i)=>r.status==='fulfilled'?r.value:{shop:SOURCES[i].shop,state:'storage_or_refresh_error'});
}
