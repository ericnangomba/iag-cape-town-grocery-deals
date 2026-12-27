import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {validateOffers,restoreBasket,activeOffers} from '../../src/lib/household.ts';
import {SOURCES,discoverLinks,publicRead,MAKRO_DOCUMENT} from './sources.ts';
import {parseVerifiedCells,parseMakroCover} from './makro.ts';
import {validateFeed} from './feed.ts';
import {mergeCatalogue,checkedState,publicHealth,retainEditions} from './state.ts';
import {inspect} from './refresh.ts';
const makro=SOURCES.find(s=>s.shop==='Makro')!;
const shoprite=SOURCES[0];
const now='2026-12-27T12:00:00Z';
const dates={from:'2026-10-26',to:'2027-01-24'};
const cells=[
 ['2 for R170',87,716,56],['(Equates to R85 per/unit)',57,704,116],
 ["KELLOGG'S",87,555,55],['Corn Flakes',87,543,54],['1.2 kg',101,531,25],
].map(([str,x,y,width])=>({str:String(str),transform:[1,0,0,1,Number(x),Number(y)],width:Number(width)}));
const raw=JSON.parse(readFileSync(new URL('../../public/offers.json',import.meta.url),'utf8'));
const old=validateOffers(raw)[0];
const renewed={...old,id:'new-rice-example',from:'2026-12-27',to:'2027-01-03',price:3899};
describe('automatic catalogue',()=>{
 it('extracts only the exact recognized product, pack, multibuy and arithmetic',()=>{
  let v=parseVerifiedCells(cells,dates,MAKRO_DOCUMENT);expect(v).toHaveLength(1);expect(v[0]).toMatchObject({shop:'Makro',size:'1.2 kg',count:2,price:17000,to:'2027-01-24',reference:null});
  expect(()=>parseVerifiedCells(cells.map(i=>i.str.includes('Equates')?{...i,str:'(Equates to R80 per/unit)'}:i),dates,MAKRO_DOCUMENT)).toThrow();
  expect(()=>parseVerifiedCells(cells.map(i=>i.str==='1.2 kg'?{...i,str:'1 kg'}:i),dates,MAKRO_DOCUMENT)).toThrow();
  expect(()=>parseVerifiedCells([...cells,{str:'Rewards card only',transform:[1,0,0,1,80,560],width:120}],dates,MAKRO_DOCUMENT)).toThrow();
 });
 it('rejects cover without matching official printed terms and scope',()=>expect(()=>parseMakroCover(cells,'changed disclaimer',MAKRO_DOCUMENT,'2026-12-27')).toThrow());
 it('disallows off-domain candidate and only discovers region-specific catalogues',()=>{
  const h='<a href="https://specials.shoprite.co.za/deals/wc-next/">WC</a><a href="https://evil.example/wc.pdf">bad</a><a href="https://specials.shoprite.co.za/deals/gp-next/">wrong region</a>';
  expect(discoverLinks(h,shoprite)).toEqual(['https://specials.shoprite.co.za/deals/wc-next/']);
 });
 it('obeys robots exclusions and access denial, with no content request',async()=>{
  const f=vi.fn(async()=>new Response('User-agent: *\nDisallow: /specials',{status:200}));
  await expect(publicRead(shoprite.index,shoprite.domain,1000,f as typeof fetch)).rejects.toThrow('robots_disallowed');
  expect(f).toHaveBeenCalledTimes(1);
 });
 it('leaves a previously verified snapshot intact when source is inaccessible',async()=>{
  const previous={shop:shoprite.shop,checkedAt:now,state:'verified' as const,detail:'verified',candidates:[],publishedAt:now,offers:[renewed]};
  const f=vi.fn(async()=>new Response('blocked',{status:403}));
  const next=await inspect(shoprite,previous,now,f as typeof fetch);
  expect(next.state).toBe('unavailable');expect(next.offers).toEqual([renewed]);expect(next.detail).toBe('access_blocked');
 });
 it('a new publication does not replace unrelated stores and expiry uses SAST',()=>{
  const a=parseVerifiedCells(cells,dates,MAKRO_DOCUMENT);
  const s={shop:makro.shop,checkedAt:now,state:'verified' as const,detail:'verified',candidates:[],publishedAt:now,offers:a};
  expect(mergeCatalogue([s],'2026-12-27').length).toBe(54);
  expect(mergeCatalogue([s],'2026-12-29')).toHaveLength(5);
  expect(mergeCatalogue([s],'2026-12-29').some(o=>o.id===a[0].id)).toBe(true);
  const next={...s,offers:[{...a[0],id:'makro-new-test',from:'2027-01-25',to:'2027-02-10',price:18000}]};
  expect(mergeCatalogue([next],'2027-01-25')).toEqual(next.offers);
  expect(mergeCatalogue([s],'2027-01-25')).toHaveLength(0);
  expect(publicHealth([s],now,mergeCatalogue([s],'2026-12-27'))).toHaveLength(6);
  expect(()=>checkedState({...s,offers:[renewed]},makro.shop)).toThrow();
  const basket=restoreBasket([{id:old.id,title:old.title,size:old.size,shop:old.shop,quantity:2}]);
  expect(basket[0].quantity).toBe(2);
  expect(activeOffers(mergeCatalogue([s],'2026-12-29'),'2026-12-29').some(x=>x.id===old.id)).toBe(false);
 });
 it('keeps the current edition until a verified future successor starts, then expires it',()=>{
  const future={...old,id:'future-rice',from:'2026-12-28',to:'2027-01-08',price:3899};
  const state={shop:shoprite.shop,checkedAt:now,state:'verified' as const,detail:'verified',candidates:[],publishedAt:now,offers:[future]};
  const key=(o:typeof old)=>o.title===old.title&&o.shop===old.shop&&o.size===old.size&&o.count===old.count;
  expect(mergeCatalogue([state],'2026-12-27').filter(key)).toEqual([old]);
  expect(mergeCatalogue([state],'2026-12-28').filter(key)).toEqual([future]);
  expect(mergeCatalogue([state],'2027-01-09').filter(key)).toEqual([]);
 });
 it('prefers a verified identical-date correction to seed and retains a current dynamic edition',()=>{
  const correction={...old,id:'corrected-rice',price:old.price-100};
  const future={...old,id:'future-rice',from:'2026-12-28',to:'2027-01-08',price:3899};
  const state={shop:shoprite.shop,checkedAt:now,state:'verified' as const,detail:'verified',candidates:[],publishedAt:now,offers:retainEditions([correction],[future],'2026-12-27')};
  expect(state.offers).toEqual([correction,future]);
  expect(mergeCatalogue([state],'2026-12-27').find(o=>o.id===correction.id)).toEqual(correction);
  expect(mergeCatalogue([state],'2026-12-27').some(o=>o.id===old.id)).toBe(false);
  expect(mergeCatalogue([state],'2026-12-28').find(o=>o.id===future.id)).toEqual(future);
  expect(retainEditions(state.offers,[{...future,price:3799}],'2026-12-28')).toEqual([{...future,price:3799}]);
 });
 it('accepts a fresh authorized Western Cape feed and rejects wrong region, loyalty/source substitution and stale data',()=>{
  const f={retailer:shoprite.shop,region:'Western Cape',currency:'ZAR',issuedAt:now,complete:true,offers:[renewed]};
  expect(validateFeed(f,shoprite,now)).toEqual([renewed]);
  expect(()=>validateFeed({...f,region:'Gauteng'},shoprite,now)).toThrow();
  expect(()=>validateFeed({...f,issuedAt:'2026-12-20T12:00:00Z'},shoprite,now)).toThrow();
  expect(()=>validateFeed({...f,offers:[{...renewed,source:'https://www.guzzle.co.za/example'}]},shoprite,now)).toThrow();
 });
});
