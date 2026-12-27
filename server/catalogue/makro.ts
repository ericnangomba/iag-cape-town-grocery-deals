import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {digest,allowedUrl} from './sources.ts';
import {isDay,validateOffers} from '../../src/lib/household.ts';
import type {Offer} from '../../src/lib/household.ts';

type Item={str:string; transform:number[]; width:number};
const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
const iso=(d:string,m:string,y:string)=>{const n=monthNames.indexOf(m)+1;return n?y+'-'+String(n).padStart(2,'0')+'-'+d.padStart(2,'0'):'';};
const weekdays='(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)';
const periodRE=new RegExp('Prices valid (?:from )?'+weekdays+' (\\d{1,2}) ([A-Za-z]+) (\\d{4}) to '+weekdays+' (\\d{1,2}) ([A-Za-z]+) (\\d{4})');
const normalize=(s:string)=>s.replace(/\s+/g,' ').trim();
function period(text:string){
 const m=normalize(text).match(periodRE);if(!m)throw Error('printed validity missing');
 const from=iso(m[1],m[2],m[3]),to=iso(m[4],m[5],m[6]);if(!isDay(from)||!isDay(to)||from>to||Date.parse(to)-Date.parse(from)>100*86400000)throw Error('invalid catalogue dates');return {from,to};
}
const specs=[
 {row:0,col:0,description:"KELLOGG'S|Corn Flakes|1.2 kg",title:"Kellogg’s Corn Flakes",size:"1.2 kg",category:"Cereal"},
 {row:0,col:2,description:"ESKORT|Viennas Smoked or Red|1 kg",title:"Eskort Smoked or Red Viennas",size:"1 kg",category:"Meat"},
 {row:0,col:3,description:"I&J|Frozen Fish Fingers|600 g",title:"I&J Frozen Fish Fingers",size:"600 g",category:"Fish"},
 {row:1,col:0,description:"RAMA|Original 70% Fat Spread Brick|500 g",title:"Rama Original 70% Fat Spread Brick",size:"500 g",category:"Dairy"},
 {row:2,col:3,description:"SUNLIGHT|Dishwashing Liquid|750 ml",title:"Sunlight Dishwashing Liquid",size:"750 ml",category:"Cleaning"},
] as const;
// Recognise only five exact product cells from the visually reviewed cover template.
// An altered layout, a new product, ambiguous terms, or price mismatch is never guessed.
export function parseMakroCover(items:Item[],backText:string,source:string,day:string):Offer[]{
 const u=allowedUrl(source,'makro.co.za');if(!/\.pdf$/i.test(u.pathname))throw Error('not a PDF');
 const text=normalize(items.map(i=>i.str).join(' '));
 if(!text.includes('Buy More, Save More...')||!text.includes('It all adds up.')||!text.includes('back page of this promotion'))throw Error('unknown cover');
 const dates=period(text), reverse=period(backText);
 if(dates.from!==reverse.from||dates.to!==reverse.to||dates.to<day||!normalize(backText).includes('Availability may vary by location')||!normalize(backText).includes('unit pricing shall only apply when purchasing the entire bulk pack'))throw Error('scope or validity not confirmed');
 // Exact terms fingerprint for the reviewed disclaimer. Altered terms require review.
 const disclaimer=normalize(backText).match(/Massmart \(trading as Builders, Makro, Game, and Jumbo Cash & Carry\).*?Customers are encouraged to visit a Massmart store to view colour samples or chips in person before making a purchase\./)?.[0];
 if(!disclaimer||digest(disclaimer)!=='a08f101fe2ce2210bdc73928cf7ea4ef02a0fd8e26a31f2127c625ef5bb32d0e')throw Error('disclaimer changed');
 return parseVerifiedCells(items,dates,u.href);
}
export function parseVerifiedCells(items:Item[], dates:{from:string;to:string}, source:string):Offer[]{
 const u=allowedUrl(source,'makro.co.za');
 const rows=[[520,730],[308,518],[78,300]];
 const columns=[[26,215],[215,415],[415,615],[615,800]];
 const results:Offer[]=[];
 for(const s of specs){
  const [ymin,ymax]=rows[s.row],[xmin,xmax]=columns[s.col];
  const cell=items.filter(i=>i.str.trim()&&i.transform[4]+i.width/2>=xmin&&i.transform[4]+i.width/2<xmax&&i.transform[5]>=ymin&&i.transform[5]<=ymax).sort((a,b)=>b.transform[5]-a.transform[5]||a.transform[4]-b.transform[4]).map(i=>normalize(i.str));
  if(cell.length!==5||cell.slice(2).join('|')!==s.description)continue;
  const p=cell[0].match(/^(?:Any )?(\d{1,2}) for R(\d{1,5}(?:\.\d{2})?)$/);
  const q=cell[1].match(/^\(Equates to R(\d{1,5}(?:\.\d{2})?) per\/(?:unit|pack)\)$/);
  if(!p||!q)continue;
  const count=Number(p[1]),price=Math.round(Number(p[2])*100),per=Math.round(Number(q[1])*100);
  if(count<2||count>20||price<100||Math.abs(Math.round(price/count)-per)>0)continue;
  results.push({id:'makro-auto-'+digest([s.title,s.size,dates.from,dates.to,count,price].join('|')).slice(0,24),shop:'Makro',title:s.title,size:s.size,category:s.category,source:u.href+'#page=1',scope:'Makro More4Less printed catalogue. Buy the full advertised quantity. Availability varies by location; confirm your Cape Town branch. While stocks last.',...dates,price,count,reference:null,loyalty:null,cataloguePage:1});
 }
 if(!results.length)throw Error('no exact approved product cell');
 return validateOffers({offers:results});
}
export async function parseMakroPdf(data:Uint8Array,source:string,day:string){
 const task=getDocument({data:new Uint8Array(data),disableFontFace:true,useSystemFonts:false});
 try{
  const pdf=await task.promise;
  if(pdf.numPages<2||pdf.numPages>60)throw Error('unexpected PDF length');
  const p=await pdf.getPage(1);
  if(Math.abs(p.view[2]-819.213)>1||Math.abs(p.view[3]-1095.16)>1)throw Error('unknown page geometry');
  const first=(await p.getTextContent()).items.filter(i=>'str'in i);
  const back=(await (await pdf.getPage(pdf.numPages)).getTextContent()).items.filter(i=>'str'in i).map(i=>i.str).join(' ');
  return parseMakroCover(first,back,source,day);
 }finally{await task.destroy();}
}
