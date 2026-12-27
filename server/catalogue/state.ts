import {getStore} from '@netlify/blobs';
import seed from '../../public/offers.json' with {type:'json'};
import {activeOffers,localDay,packKey,validateOffers} from '../../src/lib/household.ts';
import type {Offer} from '../../src/lib/household.ts';
import {SOURCES} from './sources.ts';
import type {Shop} from './sources.ts';
export type State = {
 shop:Shop; checkedAt:string; state:'verified'|'review'|'unavailable'; detail:string;
 candidates:string[]; publishedAt:string|null; offers:Offer[];
 evidence?:{url:string;sha256:string};
};
export const key=(shop:Shop)=>shop.toLowerCase().replace(/[^a-z]+/g,'-');
export const store=()=>getStore({name:'iag-catalogue-v1',consistency:'strong'});
const base=validateOffers(seed);
export const expired=(o:Offer,day:string)=>o.to<day;
const offerKey=(o:Offer)=>[o.shop,packKey(o),o.count,o.loyalty??''].join('|');
// Keep dated editions until expiry; the newer verified batch wins for the
// same edition, including corrections to its price or closing date.
export function retainEditions(previous:Offer[],incoming:Offer[],day:string) {
 const chosen=new Map<string,Offer>();
 for(const o of [...previous,...incoming])if(!expired(o,day))chosen.set(offerKey(o)+'|'+o.from,o);
 return validateOffers({offers:[...chosen.values()]});
}
export function mergeCatalogue(states:State[],day:string) {
 // A rejected or unavailable feed must not wipe other stores. Retain known dated
 // editions and prefer the latest verified exact shop + pack + terms.
 const entries=[...base,...states.flatMap(s=>s.offers)];
 const chosen=new Map<string,Offer>();
 for(const o of entries){
  if(o.from>day||expired(o,day))continue;
  const k=offerKey(o);
  const current=chosen.get(k);
  if(!current||o.from>=current.from)chosen.set(k,o);
 }
 return validateOffers({offers:[...chosen.values()]});
}
export function publicHealth(states:State[],now:string,offers:Offer[]){
 return SOURCES.map(s=>{
  const v=states.find(x=>x.shop===s.shop);
  const active=activeOffers(offers,localDay(new Date(now))).filter(o=>o.shop===s.shop);
  return {shop:s.shop,checkedAt:v?.checkedAt??null,state:v?.state??'not_checked',publishedAt:v?.publishedAt??null,offers:active.length,reviewCount:v?.state==='review'?Math.max(1,v.candidates.length):0};
 });
}
export function checkedState(v:unknown,shop:Shop):State{
 if(!v||typeof v!=='object')throw Error('invalid snapshot');
 const s=v as State;
 if(s.shop!==shop||!['verified','review','unavailable'].includes(s.state)||!Number.isFinite(Date.parse(s.checkedAt))||!Array.isArray(s.candidates)||s.candidates.length>50||!(s.publishedAt===null||Number.isFinite(Date.parse(s.publishedAt))))throw Error('invalid snapshot state');
 const offers=validateOffers({offers:s.offers});
 if(offers.some(o=>o.shop!==shop))throw Error('wrong retailer');
 return {...s,offers};
}
export async function readStates() {
 const db=store();
 const reads=await Promise.allSettled(SOURCES.map(async s=>{
  const value=await db.get(key(s.shop),{type:'json'});return value===null?null:checkedState(value,s.shop);
 }));
 return {states:reads.flatMap(r=>r.status==='fulfilled'&&r.value?[r.value]:[]),degraded:reads.some(r=>r.status==='rejected')};
}
