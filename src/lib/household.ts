export const CATEGORIES = ['Maize meal','Rice','Flour','Sugar','Cooking oil','Bread','Eggs','Milk','Meat','Vegetables','Coffee','Cleaning','Cereal','Tinned food','Fish','Dairy','Fruit','Tea','Drinks','Personal care','Snacks','Other'] as const;
export const LOYALTY = ['Checkers Xtra Savings','Shoprite Xtra Savings','Pick n Pay Smart Shopper','SPAR Rewards'] as const;
export type Category = typeof CATEGORIES[number];
export type Offer = {id:string; shop:string; title:string; size:string; category:Category; source:string; scope:string; from:string; to:string; price:number; count:number; reference:number|null; loyalty:string|null; cataloguePage:number};
export type Purchase = {id:string; date:string; label:string; paid:number; baseline:number|null};
export type Pack = {title:string;size:string};
export const packKey=(p:Pack)=>JSON.stringify([p.title.trim().toLowerCase(),p.size.trim().toLowerCase()]);
export type BasketLine = Pack & {id:string;shop:string;quantity:number};
export type MonthlyItem = {id:string;label:string;quantity:number;estimate:number|null;pack?:Pack};
export const matchesHousehold=(o:Offer,h:Household)=>h.usual.includes(o.category)||h.watch.some(p=>packKey(o)===packKey(p))||
  h.monthlyItems.some(item=>item.pack&&packKey(o)===packKey(item.pack));
export type Household = {budget:number; monthlyLimits:Record<string,number>; usual:Category[]; watch:Pack[]; purchases:Purchase[]; cards:string[]; basket:BasketLine[]; monthlyItems:MonthlyItem[]};
export const EMPTY:Household = {budget:0,monthlyLimits:{},usual:[],watch:[],purchases:[],cards:[],basket:[],monthlyItems:[]};
export const monthlyLimit=(h:Household,month:string)=>h.monthlyLimits[month]??h.budget;
export const plannedSpend=(items:MonthlyItem[])=>items.reduce((s,item)=>s+(item.estimate??0)*item.quantity,0);
export const money = (n:number) => 'R '+(n/100).toFixed(2);
export function cents(str:string):number|null {
  const m=/^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(str.trim());
  return m ? Number(m[1])*100 + Number((m[2]??'').padEnd(2,'0')) : null;
}
export function localDay(now=new Date()) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get=(type:string)=>parts.find(p=>p.type===type)?.value;
  return [get('year'),get('month'),get('day')].join('-');
}
export const isDay=(s:unknown):s is string=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const int=(v:unknown,min=0,max=999999999):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const hosts:Record<string,string>={Checkers:'checkers.co.za',Shoprite:'shoprite.co.za','Pick n Pay':'pnp.co.za',SPAR:'spar.co.za',Makro:'makro.co.za',Boxer:'boxer.co.za'};
const safeId=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9-]{1,90}$/.test(v);
const label=(v:unknown,limit:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=limit;
const validPack=(p:Pack|undefined):p is Pack=>!!p&&label(p.title,140)&&label(p.size,60);
export function restoreBasket(value:unknown):BasketLine[] {
 const seen=new Set<string>();
 return Array.isArray(value)?value.slice(0,300).flatMap((line:BasketLine)=>{
  if(!line||!safeId(line.id)||seen.has(line.id)||!validPack(line)||!Object.hasOwn(hosts,line.shop)||!int(line.quantity,1,100))return [];
  seen.add(line.id);
  return [{id:line.id,title:line.title,size:line.size,shop:line.shop,quantity:line.quantity}];
 }):[];
}
function restoreMonthlyItems(value:unknown):MonthlyItem[] {
 const seen=new Set<string>();
 return Array.isArray(value)?value.slice(0,200).flatMap((item:MonthlyItem)=>{
  if(!item||!safeId(item.id)||seen.has(item.id)||!label(item.label,140)||!int(item.quantity,1,999)||
   !(item.estimate===null||int(item.estimate))||(item.pack!==undefined&&!validPack(item.pack)))return [];
  seen.add(item.id);
  return [{id:item.id,label:item.label.trim(),quantity:item.quantity,estimate:item.estimate,
   ...(item.pack?{pack:{title:item.pack.title,size:item.pack.size}}:{})}];
 }):[];
}
export function validateOffers(value:unknown):Offer[] {
  if(!value || typeof value!=='object' || !('offers' in value) || !Array.isArray(value.offers) || value.offers.length>500) throw new Error('Invalid offer file');
  const used=new Set<string>();
  return value.offers.map((v:Offer)=>{
    if(!v||typeof v!=='object'||!['id','title','size','scope','shop','source'].every(k=>typeof v[k as keyof Offer]==='string' && String(v[k as keyof Offer]).trim().length>0) ||
       !/^[a-z0-9-]{1,90}$/.test(v.id)||used.has(v.id)||!Object.hasOwn(hosts,v.shop)||!CATEGORIES.includes(v.category)||
       !isDay(v.from)||!isDay(v.to)||v.from>v.to||!int(v.price,1)||!int(v.count,1,20)||!int(v.cataloguePage,1,300)||
       !(v.reference===null||int(v.reference,v.price))||!(v.loyalty===null||(typeof v.loyalty==='string'&&v.loyalty.trim()&&v.loyalty.length<80))) throw Error('Invalid or duplicate offer');
    const u=new URL(v.source), host=hosts[v.shop];
    const isPickNPayMirror=v.shop==='Pick n Pay'&&u.hostname==='www.guzzle.co.za'&&u.pathname==='/specials/catalogue/106322/pick-n-pay';
    if(u.protocol!=='https:'||u.username||u.password||u.port||!(u.hostname===host||u.hostname.endsWith('.'+host)||isPickNPayMirror)) throw Error('Source is not the retailer');
    used.add(v.id);return v;
  });
}
export const activeOffers=(offers:Offer[],day:string)=>offers.filter(o=>o.from<=day&&day<=o.to);
export function quote(o:Offer,packs:number,hasCard:boolean) {
  if(!int(packs,1,100) || packs%o.count!==0 || (!!o.loyalty&&!hasCard)) return null;
  const groups=packs/o.count;
  return {paid:o.price*groups, baseline:o.reference===null?null:o.reference*groups};
}
export function restore(value:unknown):Household {
  const h=value as Partial<Household>|null;
  if(!h || typeof h!=='object') return EMPTY;
  const ids=new Set<string>(),seenPacks=new Set<string>();
  const watch=Array.isArray(h.watch)?h.watch.slice(0,100).filter(x=>{if(!x||typeof x.title!=='string'||!x.title.trim()||x.title.length>100||typeof x.size!=='string'||!x.size.trim()||x.size.length>50||seenPacks.has(packKey(x)))return false;seenPacks.add(packKey(x));return true;}).map(x=>({title:x.title,size:x.size})):[];
  return {watch,budget:int(h.budget)?h.budget:0,basket:restoreBasket(h.basket),monthlyItems:restoreMonthlyItems(h.monthlyItems),
    monthlyLimits:Object.fromEntries(Object.entries(h.monthlyLimits??{}).filter(([m,n])=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)&&int(n)).slice(0,240)),usual:Array.isArray(h.usual)?[...new Set(h.usual.filter(x=>CATEGORIES.includes(x)))]:[],
    cards:Array.isArray(h.cards)?[...new Set(h.cards.filter(x=>(LOYALTY as readonly string[]).includes(x)))]:[],
    purchases:Array.isArray(h.purchases)?h.purchases.slice(0,2000).filter(p=>{
      if(!p||typeof p.id!=='string'||ids.has(p.id)||!isDay(p.date)||typeof p.label!=='string'||!p.label.trim()||p.label.length>140||!int(p.paid,1)||!(p.baseline===null||int(p.baseline)))return false;
      ids.add(p.id);return true;
    }):[]};
}
export function monthly(h:Household,month:string) {
  return h.purchases.filter(p=>p.date.startsWith(month+'-')).reduce((b,p)=>({spent:b.spent+p.paid,saved:b.saved+(p.baseline===null?0:Math.max(0,p.baseline-p.paid))}),{spent:0,saved:0});
}
