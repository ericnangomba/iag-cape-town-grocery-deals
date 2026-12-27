import robotsParser from 'robots-parser';
import {createHash} from 'node:crypto';

export const SOURCES = [
 {shop:'Shoprite',index:'https://www.shoprite.co.za/specials',domain:'shoprite.co.za'},
 {shop:'Checkers',index:'https://www.checkers.co.za/specials',domain:'checkers.co.za'},
 {shop:'SPAR',index:'https://www.spar.co.za/regional-specials/WC',domain:'spar.co.za'},
 {shop:'Makro',index:'https://business.makro.co.za/promotions',domain:'makro.co.za'},
 {shop:'Pick n Pay',index:'https://www.pnp.co.za/catalogues',domain:'pnp.co.za'},
 {shop:'Boxer',index:'https://www.boxer.co.za/promotions/western-cape/superstores',domain:'boxer.co.za'},
] as const;
export type Source = typeof SOURCES[number];
export type Shop = Source['shop'];
export const MAKRO_DOCUMENT = 'https://business.makro.co.za/sys-master/root/h6c/h4a/30621104504862/MAKRO%20Q4_M4L_Digital%20Broadsheet_2026.pdf';
export const BOT = 'IAGCatalogueReader/1.0 (+https://github.com/ericnangomba/iag-cape-town-grocery-deals)';
export type Fetcher=typeof fetch;
export const digest=(data:Uint8Array|string)=>createHash('sha256').update(data).digest('hex');
export function allowedUrl(value:string,domain:string){
 const u=new URL(value);
 if(u.protocol!=='https:'||u.username||u.password||u.port||!(u.hostname===domain||u.hostname.endsWith('.'+domain))) throw new Error('off-domain URL');
 u.hash='';return u;
}
export class SourceError extends Error {code:string;constructor(code:string){super(code);this.code=code;}}
async function boundedBody(response:Response,max:number){
 if(Number(response.headers.get('content-length'))>max||!response.body)throw new SourceError('size_limit');
 const reader=response.body.getReader();const chunks:Uint8Array[]=[];let n=0;
 try{for(;;){const v=await reader.read();if(v.done)break;n+=v.value.length;if(n>max){await reader.cancel();throw new SourceError('size_limit');}chunks.push(v.value);}}
 finally{reader.releaseLock();}
 return Buffer.concat(chunks,n);
}
export async function publicRead(url:string,domain:string,max:number,fetcher:Fetcher=fetch,timeout=6000){
 const u=allowedUrl(url,domain);const robots=new URL('/robots.txt',u);
 // Never bypass denied access, bot protection, cookie walls or redirects.
 const req=(url:URL)=>fetcher(url,{redirect:'manual',headers:{'User-Agent':BOT,Accept:'text/plain, text/html, application/pdf, application/json'},signal:AbortSignal.timeout(timeout)});
 const r=await req(robots);
 if(r.status===403||r.status===429)throw new SourceError('access_blocked');
 if(r.status!==404&&!r.ok)throw new SourceError('robots_unavailable');
 if(r.status!==404){const rules=robotsParser(robots.href,(await boundedBody(r,128000)).toString('utf8'));if(rules.isAllowed(u.href,BOT.split('/')[0])!==true)throw new SourceError('robots_disallowed');const delay=rules.getCrawlDelay(BOT.split('/')[0]);if(delay&&delay>2)throw new SourceError('crawl_delay_review');if(delay)await new Promise(r=>setTimeout(r,delay*1000));}
 const response=await req(u);
 if(response.status===403||response.status===429)throw new SourceError('access_blocked');
 if(response.status>=300&&response.status<400)throw new SourceError('redirect_review');
 if(!response.ok)throw new SourceError('source_http_'+response.status);
 const body=await boundedBody(response,max);
 return {body,contentType:response.headers.get('content-type')??''};
}
export function discoverLinks(html:string,source:Source) {
 const found=new Set<string>();
 // Catalogue links only, no images, no private or product endpoints.
 for(const match of html.matchAll(/(?:href|data-href|data-url|src)\s*=\s*["']([^"']+)["']/gi)){
  try{const u=allowedUrl(new URL(match[1].replace(/&amp;/g,'&'),source.index).href,source.domain);
   const sparImage=source.shop==='SPAR'&&/\/assets\/cms\/SWC[_-]?\d+[^/]*\.(?:jpg|jpeg|png)$/i.test(u.pathname);
   if(!sparImage&&!/\.(?:pdf)$/i.test(u.pathname)&&!(u.hostname.startsWith('specials.')&&/\/deals\//i.test(u.pathname)))continue;
   if(!sparImage&&source.shop!=='Makro'&&!/(western.?cape|cape.?town|\/wc|\bwc|wc[a-z])/i.test(u.href))continue;
   u.search='';found.add(u.href);
  }catch{}
 }
 return [...found].sort().slice(0,50);
}
export async function discover(source:Source,fetcher:Fetcher=fetch) {
 const r=await publicRead(source.index,source.domain,2_000_000,fetcher,4500);
 if(!r.contentType.includes('html'))throw new SourceError('unexpected_format');
 const html=r.body.toString('utf8');
 if(/captcha|access denied|verify you are human|just a moment/i.test(html.slice(0,10000))&&!/catalogue|specials/i.test(html.slice(0,10000)))throw new SourceError('access_blocked');
 return discoverLinks(html,source);
}
