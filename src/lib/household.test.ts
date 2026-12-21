import {describe,it,expect} from 'vitest';
import catalogue from '../../public/offers.json';
import {EMPTY,activeOffers,cents,localDay,monthly,quote,restore,validateOffers,matchesHousehold,monthlyLimit,plannedSpend,restoreBasket} from './household';
const offers=validateOffers(catalogue);
const bundle=validateOffers({offers:[{
 id:'controlled-sugar',shop:'Shoprite',title:'Sugar',size:'2 kg',category:'Sugar',
 source:'https://www.shoprite.co.za/specials',scope:'Cape Town',from:'2026-12-07',to:'2026-12-27',
 price:5900,count:2,reference:8198,loyalty:'Shoprite Xtra Savings',cataloguePage:1,
} ]})[0];
describe('retailer offers',()=>{
 it('validates every published record without requiring offers to exist',()=>{
  expect(offers).toHaveLength(catalogue.offers.length);
 });
 it('keeps start and end dates inclusive in South Africa, then expires at midnight',()=>{
  expect(activeOffers([bundle],'2026-12-06')).toHaveLength(0);
  expect(activeOffers([bundle],'2026-12-07')).toHaveLength(1);
  expect(activeOffers([bundle],localDay(new Date('2026-12-27T21:59:59Z')))).toHaveLength(1);
  expect(activeOffers([bundle],localDay(new Date('2026-12-27T22:00:00Z')))).toHaveLength(0);
 });
 it('rejects malformed prices, duplicates, non-retailer links and imaginary dates',()=>{
  for(const bad of [{price:12.5},{to:'2026-02-30'},{source:'https://shoprite.co.za.evil.invalid/'},{source:'javascript:alert(0)'},{count:0},{reference:1}]){
   expect(()=>validateOffers({offers:[{...bundle,...bad}]})).toThrow();
  }
  expect(()=>validateOffers({offers:[bundle,bundle]})).toThrow();
 });
 it('requires the right number of packs and a declared loyalty card',()=>{
  const sugar={...bundle,price:5900,reference:8198};
  expect(quote(sugar,1,true)).toBeNull();
  expect(quote(sugar,2,false)).toBeNull();
  expect(quote(sugar,3,true)).toBeNull();
  expect(quote(sugar,2,true)).toEqual({paid:5900,baseline:8198});
  expect(quote(sugar,4,true)?.paid).toBe(11800);
 });
});
describe('household ledger',()=>{
 it('parses rand to integer cents and rejects ambiguous amounts',()=>{
  expect(cents('0.1')).toBe(10);
  expect(cents('59.99')).toBe(5999);
  for(const bad of ['-1','1,000','1.001','1e3','']) expect(cents(bad)).toBeNull();
 });
 it('does not present estimated basket savings as recorded household savings',()=>{
  const p={id:'a',label:'Rice',date:'2026-12-23',paid:3499,baseline:4000};
  const state={...EMPTY,purchases:[p,{...p,id:'b',paid:500,baseline:null},{...p,id:'c',paid:999,baseline:700},{...p,id:'d',date:'2027-01-01'}]};
  expect(monthly(state,'2026-12')).toEqual({spent:4998,saved:501});
  expect(monthly(state,'2027-01')).toEqual({spent:3499,saved:501});
 });
 it('filters corrupted records and preserves explicit zero budget',()=>{
  expect(restore(null)).toEqual(EMPTY);
  const p={id:'a',label:'Milk',date:'2026-12-23',paid:1999,baseline:null};
  expect(restore({budget:0,usual:['Milk','Milk','Unknown'],purchases:[null,p,p,{...p,id:'b',paid:-1}]})).toEqual({...EMPTY,usual:['Milk'],purchases:[p]});
 });
});

it('watches an exact product across shops, not a different pack size',()=>{
 const h={...EMPTY,watch:[{title:bundle.title,size:bundle.size}]};
 expect(matchesHousehold(bundle,h)).toBe(true);
 expect(matchesHousehold({...bundle,shop:'Checkers'},h)).toBe(true);
 expect(matchesHousehold({...bundle,size:'10 kg'},h)).toBe(false);
});

it('keeps basket identities and quantities independent of the live catalogue',()=>{
 const item={id:'old-offer',shop:'SPAR',title:'Rice',size:'2 kg',quantity:2};
 expect(restore({basket:[item]}).basket).toEqual([item]);
 expect(restoreBasket([item,item,{...item,id:'bad',quantity:0}])).toEqual([item]);
});

it('preserves recurring quantities, totals only known estimates, and separates monthly limits',()=>{
 const h=restore({budget:150000,monthlyLimits:{'2026-12':0,'2027-01':120000,'2027-13':10},monthlyItems:[
  {id:'rice',label:'Rice',quantity:3,estimate:3500,pack:{title:bundle.title,size:bundle.size}},
  {id:'milk',label:'Milk',quantity:4,estimate:null},
 ]});
 expect(monthlyLimit(h,'2026-12')).toBe(0);
 expect(monthlyLimit(h,'2027-01')).toBe(120000);
 expect(monthlyLimit(h,'2027-02')).toBe(150000);
 expect(plannedSpend(h.monthlyItems)).toBe(10500);
 expect(matchesHousehold(bundle,h)).toBe(true);
 expect(matchesHousehold({...bundle,size:'10 kg'},h)).toBe(false);
});
