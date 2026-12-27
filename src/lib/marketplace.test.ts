import { readFileSync } from 'node:fs';
import { describe,expect,it } from 'vitest';
import { activeOffers,packKey,quote,validateOffers } from './household';
import { exactPackPhoto } from './packPhotos';
const offers=validateOffers(JSON.parse(readFileSync(new URL('../../public/offers.json',import.meta.url),'utf8')));
describe('Western Cape catalogue',()=>{
 it('includes six sourced retailers and matches exact product and pack sizes only',()=>{
  expect(new Set(activeOffers(offers,'2026-12-21').map(x=>x.shop)).size).toBe(6);
  const tastic=offers.find(x=>x.id.startsWith('pnp-tastic')||(x.shop==='Pick n Pay'&&x.title.startsWith('Tastic')))!;
  expect(offers.filter(o=>packKey(o)===packKey(tastic)).map(x=>x.shop).sort()).toEqual(['Checkers','Pick n Pay','Shoprite']);
  expect(offers.filter(o=>o.title===tastic.title&&o.size==='10 kg').every(x=>packKey(x)!==packKey(tastic))).toBe(true);
  for(const o of offers){const photo=exactPackPhoto(o);if(photo)expect(readFileSync(new URL('../../public/pack-photos/'+photo.file,import.meta.url)).length).toBeGreaterThan(1000);}
 });
 it('honours advertised multi-buy, card requirements and expiry',()=>{
  const spar=offers.find(x=>x.shop==='SPAR'&&x.title.startsWith('Danone'))!;
  expect(quote(spar,1,true)).toBeNull();
  expect(quote(spar,2,false)).toBeNull();
  expect(quote(spar,2,true)?.paid).toBe(4800);
  expect(activeOffers(offers,'2026-12-28').every(x=>x.shop==='Makro')).toBe(true);
  expect(activeOffers(offers,'2026-12-29')).toHaveLength(5);
  expect(activeOffers(offers,'2027-01-25')).toHaveLength(0);
 });
 it('rejects source substitutions outside the narrowly allowed retailer catalogue',()=>{
  const pnp=offers.find(x=>x.shop==='Pick n Pay')!;
  expect(()=>validateOffers({offers:[{...pnp,source:'https://www.guzzle.co.za/anything'}]})).toThrow();
 });
});
