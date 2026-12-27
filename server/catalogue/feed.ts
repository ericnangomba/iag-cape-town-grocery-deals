import {validateOffers,isDay,localDay} from '../../src/lib/household.ts';
import type {Offer} from '../../src/lib/household.ts';
import type {Source,Fetcher} from './sources.ts';
import {allowedUrl,digest,SourceError} from './sources.ts';
/**
 * Contract for a licensed/retailer-authorized feed. Disabled unless a feed URL,
 * authorization token and explicit enabled flag have been configured by owner.
 * No claims that such a source is currently available.
 */
export function validateFeed(value:unknown,source:Source,now:string):Offer[]{
 if(!value||typeof value!=='object')throw Error('invalid licensed feed');
 const f=value as {retailer?:string;region?:string;currency?:string;issuedAt?:string;offers?:unknown;complete?:boolean};
 const day=localDay(new Date(now)),issued=Date.parse(f.issuedAt??'');
 if(f.retailer!==source.shop||f.region!=='Western Cape'||f.currency!=='ZAR'||f.complete!==true||!Number.isFinite(issued)||issued>Date.parse(now)+5*60_000||Date.parse(now)-issued>48*3600000)throw Error('feed scope, currency or freshness not verified');
 const offers=validateOffers({offers:f.offers});
 if(!offers.length||offers.length>60||offers.some(o=>o.shop!==source.shop||!isDay(o.to)||o.to<day||Date.parse(o.to)-Date.parse(o.from)>100*86400000||!/(western cape|cape town|national|all south african stores)/i.test(o.scope)))throw Error('feed contains stale, out-of-region or ambiguous prices');
 for(const o of offers)allowedUrl(o.source,source.domain);
 return offers;
}
export async function approvedFeed(source:Source,now:string,fetcher:Fetcher=fetch){
 const prefix='IAG_FEED_'+source.shop.toUpperCase().replace(/[^A-Z]/g,'_');
 if(process.env[prefix+'_ENABLED']!=='true')return null;
 const url=process.env[prefix+'_URL'], token=process.env[prefix+'_TOKEN'];
 if(!url||!token)throw new SourceError('feed_not_configured');
 const u=new URL(url);
 // The credentials are sent only to this owner-configured HTTPS host. Redirects
 // are forbidden so secrets can never be forwarded to another host.
 if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||/^\d+[.\d]*$/.test(u.hostname)||/\.(local|localhost|internal|test)$/.test(u.hostname))throw Error('unsupported approved feed URL');
 const response=await fetcher(u,{redirect:'error',signal:AbortSignal.timeout(6500),headers:{Accept:'application/json',Authorization:'Bearer '+token}});
 if(!response.ok||!response.headers.get('content-type')?.includes('application/json')||!response.body)throw new SourceError('licensed_feed_unavailable');
 const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try {for(;;){const c=await reader.read();if(c.done)break;size+=c.value.length;if(size>1_500_000){await reader.cancel();throw Error('feed size');}chunks.push(c.value);}}finally{reader.releaseLock();}
 const bytes=Buffer.concat(chunks,size);
 return {offers:validateFeed(JSON.parse(bytes.toString('utf8')),source,now),sha256:digest(bytes)};
}
