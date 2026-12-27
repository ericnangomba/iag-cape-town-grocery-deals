import {useEffect,useState} from 'react';
import { Account,apiJson } from './Account';
import {exactPackPhoto} from './lib/packPhotos';
import {CATEGORIES,EMPTY,activeOffers,cents,localDay,money,monthly,monthlyLimit,plannedSpend,quote,restore,restoreBasket,validateOffers,matchesHousehold,packKey} from './lib/household';
import type {BasketLine,Category,MonthlyItem,Offer,Purchase} from './lib/household';
const base=import.meta.env.BASE_URL;
const retailers = [
 ['Shoprite','https://www.shoprite.co.za/specials','shoprite'],
 ['Checkers','https://www.checkers.co.za/specials','checkers'],
 ['SPAR','https://www.spar.co.za/regional-specials/WC','spar'],
 ['Makro','https://www.makro.co.za/catalogues-store','makro'],
 ['Pick n Pay','https://www.pnp.co.za/catalogues','pnp'],
 ['Boxer','https://www.boxer.co.za/promotions/western-cape/superstores','boxer'],
] as const;
const group = (name:string, values:Category[], icon:string)=>({name,values,icon});
const departments=[
 group('Pantry',['Maize meal','Rice','Flour','Sugar','Cooking oil','Cereal','Tinned food'],'grain'),
 group('Meat & fish',['Meat','Fish'],'meat'),
 group('Dairy & eggs',['Milk','Eggs','Dairy'],'dairy'),
 group('Bakery',['Bread'],'bread'),
 group('Fresh produce',['Vegetables','Fruit'],'produce'),
 group('Drinks',['Coffee','Tea','Drinks'],'cup'),
 group('Household',['Cleaning','Personal care'],'home'),
 group('Snacks & more',['Snacks','Other'],'more'),
];
function Icon({name,size=22}:{name:string;size?:number}) {
 const paths:Record<string,string>={search:'M21 21l-4.3-4.3 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',bag:'M5 8h14l2 13H3L5 8zm3 2V6a4 4 0 0 1 8 0v4',pin:'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',grain:'M12 22V4m0 6C7 10 5 7 5 4c5 0 7 2 7 6zm0 5c5 0 7-3 7-6-5 0-7 2-7 6zm0 4c-5 0-7-3-7-6 5 0 7 2 7 6',meat:'M5 17c-3-3 1-11 6-13 4-2 9 1 9 5 0 5-5 9-12 10-1 0-2 0-3-2zm7-4c2 0 4-2 4-4',dairy:'M8 3h8v4l3 4v10H5V11l3-4V3zm0 4h8m-11 5h14',bread:'M5 20v-8c-7-4 1-9 7-9s14 5 7 9v8H5zm4-8v4m6-4v4',produce:'M12 8c-4-4-10-1-9 5 1 5 4 9 9 7 5 2 8-2 9-7 1-6-5-9-9-5zm0 0c-1-3 0-5 2-7',cup:'M3 7h14v5c0 5-3 7-7 7s-7-2-7-7V7zm14 1h2a3 3 0 0 1 0 6h-2M2 22h18',home:'M3 11l9-8 9 8m-2-2v12H5V9m5 12v-7h4v7',more:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',arrow:'M5 12h14m-6-6 6 6-6 6',plus:'M12 5v14M5 12h14'};
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
function ShopMark({shop}:{shop:string}){
 const slug=retailers.find(([name])=>name===shop)?.[2];
 return <span className={`shop-mark shop-${slug??'other'}`}>{slug&&['spar','makro','shoprite','checkers','pnp','boxer'].includes(slug)?<img src={base+'retailers/'+slug+'.png'} alt={shop}/>:shop}</span>;
}
const shortDate=(value:string)=>new Intl.DateTimeFormat('en-ZA',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));

const guestBasketKey='iag-guest-basket-v1';
function readGuestBasket(){
 try{return restoreBasket(JSON.parse(localStorage.getItem(guestBasketKey)??'[]'));}catch{return [];}
}
function basketQuantity(lines:BasketLine[],offer:Offer,delta:number){
 const previous=lines.find(line=>line.id===offer.id);
 const quantity=(previous?.quantity??0)+delta;
 if(quantity<=0)return lines.filter(line=>line.id!==offer.id);
 if(quantity>100||(!previous&&lines.length>=300))return lines;
 const item={id:offer.id,title:offer.title,size:offer.size,shop:offer.shop,quantity};
 return previous?lines.map(line=>line.id===item.id?item:line):[...lines,item];
}

export function App(){
 const [h,setH]=useState(EMPTY),[revision,setRevision]=useState<number|null>(null),[account,setAccount]=useState<'checking'|'guest'|'unavailable'|'private'>('checking'),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const [guestCards,setGuestCards]=useState<string[]>([]);
 const [offers,setOffers]=useState<Offer[]>([]),[status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading');
 const [sourceHealth,setSourceHealth]=useState<{shop:string;checkedAt:string|null;state:string;offers:number}[]>([]);
 const [day,setDay]=useState(localDay),[month,setMonth]=useState(localDay().slice(0,7));
 const [filter,setFilter]=useState<Category|''>(''),[shop,setShop]=useState(''),[only,setOnly]=useState(false),[search,setSearch]=useState('');
 const [department,setDepartment]=useState(''),[sort,setSort]=useState('featured'),[limit,setLimit]=useState(20),[expanded,setExpanded]=useState('');
 const [guestBasket,setGuestBasket]=useState(readGuestBasket),[guestStorageError,setGuestStorageError]=useState(false);
 const [saveFailed,setSaveFailed]=useState(false);
 const [itemLabel,setItemLabel]=useState(''),[quantity,setQuantity]=useState('1'),[estimate,setEstimate]=useState(''),[editing,setEditing]=useState<string|null>(null);
 const privateView=account==='private';
 const basket=privateView?h.basket:account==='checking'?[]:guestBasket;
 const budgetForMonth=monthlyLimit(h,month);
 useEffect(()=>{setBudget(budgetForMonth?(budgetForMonth/100).toFixed(2):'');},[budgetForMonth,month]);
 const [budget,setBudget]=useState('');
 const [label,setLabel]=useState(''),[date,setDate]=useState(localDay),[paid,setPaid]=useState(''),[baseline,setBaseline]=useState('');
 const [notice,setNotice]=useState(''),[reset,setReset]=useState(false);
 function update(fn:(previous:typeof EMPTY)=>typeof EMPTY){setH(fn);setDirty(true);setSaveFailed(false);}
 async function loadAccount(){
  try{const r=await apiJson('household');
   if(r.status===401){setAccount('guest');setH(EMPTY);setRevision(null);return false;}
   if(!r.ok||!Number.isSafeInteger(r.data.revision)){setAccount('unavailable');return false;}
   const next=restore(r.data.household);setH(next);setRevision(r.data.revision);setDirty(false);setSaveFailed(false);setSaveFailed(false);setAccount('private');return true;
  }catch{setAccount('unavailable');return false;}
 }
 useEffect(()=>{void loadAccount();},[]);
 useEffect(()=>{
  if(!dirty)return;
  const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
  window.addEventListener('beforeunload',warn);
  return()=>window.removeEventListener('beforeunload',warn);
 },[dirty]);
 async function saveAccount(state=h){
  if(busy||revision===null)return;
  setBusy(true);
  try{
   const r=await apiJson('household','PUT',{revision,household:state});
   if(!r.ok){setSaveFailed(true);setNotice(r.data.error??'Your changes could not be saved. Try again.');return;}
   setRevision(r.data.revision);setDirty(false);setSaveFailed(false);setNotice('Saved to your household account.');
  }catch{setSaveFailed(true);setNotice('Your changes are not saved. Reconnect and retry.');}
  finally{setBusy(false);}
 }
 useEffect(()=>{
  if(!privateView||!dirty||busy||saveFailed||revision===null)return;
  const timer=window.setTimeout(()=>{void saveAccount();},350);
  return()=>window.clearTimeout(timer);
 },[h,privateView,dirty,busy,saveFailed,revision]);
 function clearItemForm(){setEditing(null);setItemLabel('');setQuantity('1');setEstimate('');}
 async function signOut(){
  if(dirty&&!window.confirm('You have unsaved household changes. Sign out and discard them?'))return;
  try{setBusy(true);const r=await apiJson('auth/sign-out','POST',{});
   if(!r.ok)throw Error();setAccount('guest');setH(EMPTY);setRevision(null);setDirty(false);setBudget('');setLabel('');setPaid('');setBaseline('');setNotice('');setReset(false);setGuestCards([]);setOnly(false);clearItemForm();setSaveFailed(false);
  }catch{setNotice('Could not sign out. Try again before leaving a shared device.');}
  finally{setBusy(false);}
 }
 useEffect(()=>{
   let live=true;let req:AbortController|undefined;
   async function refresh(){
     req?.abort(); const ac=new AbortController(); req=ac;
     const timeout=window.setTimeout(()=>ac.abort(),8000);
     setDay(localDay());
     try{const res=await fetch(base+'offers.json',{cache:'no-store',signal:ac.signal});if(!res.ok)throw Error();
       const data=await res.json();const v=validateOffers(data);if(live&&req===ac){setOffers(v);setSourceHealth(Array.isArray(data.sources)?data.sources.filter((x:unknown)=>!!x&&typeof x==='object'&&'shop'in x&&retailers.some(([name])=>name===x.shop)&&'checkedAt'in x&&(x.checkedAt===null||typeof x.checkedAt==='string'&&Number.isFinite(Date.parse(x.checkedAt)))&&'state'in x&&typeof x.state==='string'&&'offers'in x&&typeof x.offers==='number'):[]);setStatus('ready');}
     }catch{if(live&&req===ac){setOffers([]);setSourceHealth([]);setStatus('unavailable');}}
     finally{window.clearTimeout(timeout);}
   }
   function offline(){req?.abort();req=undefined;setDay(localDay());setOffers([]);setSourceHealth([]);setStatus('unavailable');}
   const tick=window.setInterval(()=>{setDay(localDay());},15_000);
   const refreshTimer=window.setInterval(refresh,300_000);
   window.addEventListener('online',refresh);window.addEventListener('offline',offline); window.addEventListener('focus',refresh);
   void refresh();return()=>{live=false;req?.abort();window.clearInterval(tick);window.clearInterval(refreshTimer);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);window.removeEventListener('offline',offline);};
 },[]);
 const cards=privateView?h.cards:guestCards;
 const active=activeOffers(offers,day), matches=privateView?active.filter(o=>matchesHousehold(o,h)):[];
 const shops=retailers.filter(([name])=>active.some(o=>o.shop===name));
 const dept=departments.find(d=>d.name===department);
 const words=search.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const matched=active.filter(o=>(!filter||o.category===filter)&&(!dept||dept.values.includes(o.category))&&(!shop||o.shop===shop)&&(!only||matchesHousehold(o,h))&&words.every(w=>[o.title,o.size,o.category,o.shop].join(' ').toLowerCase().includes(w)));
 const grouped=new Map<string,Offer[]>();
 for(const o of matched){const key=packKey(o);grouped.set(key,[...(grouped.get(key)??[]),o]);}
 const unit=(o:Offer)=>o.price/o.count;
 const byPrice=(a:Offer,b:Offer)=>unit(a)-unit(b)||a.count-b.count||a.shop.localeCompare(b.shop);
 const groups=Array.from(grouped,([key,items])=>({key,items:[...items].sort(byPrice),all:active.filter(other=>packKey(other)===key).sort(byPrice)}));
 if(sort==='featured')groups.sort((a,b)=>Number(!!exactPackPhoto(b.items[0]))-Number(!!exactPackPhoto(a.items[0]))||b.all.length-a.all.length);
 if(sort==='price')groups.sort((a,b)=>byPrice(a.items[0],b.items[0]));
 if(sort==='stores')groups.sort((a,b)=>new Set(b.all.map(o=>o.shop)).size-new Set(a.all.map(o=>o.shop)).size);
 if(sort==='ending')groups.sort((a,b)=>a.items[0].to.localeCompare(b.items[0].to));
 const basketCount=basket.reduce((sum,line)=>sum+line.quantity,0);
 function clear(){setSearch('');setDepartment('');setFilter('');setShop('');setOnly(false);setLimit(20);}
 const lines=basket.map(line=>{const o=active.find(d=>d.id===line.id&&d.shop===line.shop&&packKey(d)===packKey(line));return {...line,o,q:o?quote(o,line.quantity,!o.loyalty||cards.includes(o.loyalty)):null};});
 const total=lines.reduce((s,l)=>s+(l.q?.paid??0),0);
 const totals=monthly(h,month);
 const plan=plannedSpend(h.monthlyItems);
 function writeGuestBasket(next:BasketLine[]){
  setGuestBasket(next);
  try{if(next.length)localStorage.setItem(guestBasketKey,JSON.stringify(next));else localStorage.removeItem(guestBasketKey);setGuestStorageError(false);}catch{setGuestStorageError(true);}
 }
 function change(offer:Offer,delta:number){
  if(busy||account==='checking')return;
  if(privateView)update(v=>({...v,basket:basketQuantity(v.basket,offer,delta)}));
  else writeGuestBasket(basketQuantity(guestBasket,offer,delta));
 }
 function removeBasket(id:string){
  if(privateView)update(v=>({...v,basket:v.basket.filter(l=>l.id!==id)}));else writeGuestBasket(guestBasket.filter(l=>l.id!==id));
 }
 function addGuestBasket(){
  const existing=new Set(h.basket.map(line=>line.id));
  const incoming=guestBasket.filter(line=>!existing.has(line.id));
  if(!incoming.length){setNotice('Those items are already in your account basket.');return;}
  if(h.basket.length+incoming.length>300){setNotice('Remove items from the account basket before copying this list.');return;}
  update(v=>({...v,basket:[...v.basket,...incoming]}));
 }
 function addMonthlyFromBasket(line:BasketLine){
  if(h.monthlyItems.length>=200||h.monthlyItems.some(item=>item.pack&&packKey(item.pack)===packKey(line)))return;
  const item:MonthlyItem={id:crypto.randomUUID(),label:line.title+' · '+line.size,quantity:line.quantity,estimate:null,pack:{title:line.title,size:line.size}};
  if(item.label.length>140)item.label=line.title;
  update(v=>({...v,monthlyItems:[...v.monthlyItems,item]}));
 }
 function saveMonthlyItem(e:React.FormEvent){
  e.preventDefault();
  const qty=Number(quantity), price=estimate.trim()===''?null:cents(estimate);
  if(!itemLabel.trim()||!Number.isInteger(qty)||qty<1||qty>999||(estimate.trim()!==''&&price===null)||(!editing&&h.monthlyItems.length>=200)){
   setNotice('Enter a name, a quantity from 1 to 999 and, optionally, a valid estimated price.');return;
  }
  const item:MonthlyItem={id:editing??crypto.randomUUID(),label:itemLabel.trim(),quantity:qty,estimate:price};
  update(v=>({...v,monthlyItems:editing?v.monthlyItems.map(old=>old.id===editing?{...old,...item}:old):[...v.monthlyItems,item]}));
  clearItemForm();
 }
 function toggle(category:Category){update(v=>({...v,usual:v.usual.includes(category)?v.usual.filter(x=>x!==category):[...v.usual,category]}));}
 function savePurchase(e:React.FormEvent){e.preventDefault();const actual=cents(paid),reference=baseline.trim()===''?null:cents(baseline);
   if(actual===null||actual<=0||(baseline.trim()!==''&&reference===null)||!label.trim()||date>day||h.purchases.length>=2000){setNotice('Check the purchase details. If your history is full, export it before deleting older entries.');return;}
   const p:Purchase={id:crypto.randomUUID(),date,label:label.trim(),paid:actual,baseline:reference};
   update(v=>({...v,purchases:[p,...v.purchases]}));setMonth(date.slice(0,7));setLabel('');setPaid('');setBaseline('');
 }
 function exportData(){const url=URL.createObjectURL(new Blob([JSON.stringify(h,null,2)],{type:'application/json'})); const a=document.createElement('a');a.href=url;a.download='household-grocery-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function importData(file:File|undefined){if(!file)return;try{
   if(file.size>1_500_000)throw Error();
   const obj=JSON.parse(await file.text());
   if(!obj||!Array.isArray(obj.usual)||!Array.isArray(obj.purchases)||!Array.isArray(obj.cards)||!Number.isInteger(obj.budget))throw Error();
   const normalized=restore(obj);if(normalized.purchases.length!==obj.purchases.length||['basket','monthlyItems','watch','cards'].some(key=>obj[key]!==undefined&&(!Array.isArray(obj[key])||obj[key].length!==normalized[key as 'basket'|'monthlyItems'|'watch'|'cards'].length))||
     (obj.monthlyLimits!==undefined&&(!obj.monthlyLimits||typeof obj.monthlyLimits!=='object'||Array.isArray(obj.monthlyLimits)||Object.keys(obj.monthlyLimits).length!==Object.keys(normalized.monthlyLimits).length)))throw Error();
   if(!window.confirm('Replace your current household data with this backup?'))return;
   update(()=>normalized);clearItemForm();
 }catch{setNotice('The backup was not valid. Your existing data was kept.');}}
 return <><a href="#offers" className="market-skip">Skip to groceries</a>
 <header className="market-header"><div className="family-wrap market-masthead">
 <a href="#" className="market-brand" aria-label="IAG Cape Town Grocery Deals home"><span className="market-symbol"><Icon name="bag" size={25}/></span><span><strong>Grocery Deals</strong><small>IAG CAPE TOWN</small></span></a>
 <label className="market-search"><Icon name="search"/><span className="market-sr">Search groceries, brands or retailers</span><input type="search" placeholder="Search rice, milk or your favourite brand…" value={search} onChange={e=>{setSearch(e.target.value);setLimit(20);}}/></label>
 <nav className="market-nav" aria-label="Main navigation"><a href="#budget">Household budget</a><a className="market-basket-link" href="#basket" aria-label={`Basket, ${basketCount} packs`}><Icon name="bag" size={19}/> <span>Basket</span><b>{basketCount}</b></a></nav>
 </div></header>
 <main className="family-wrap market-main"><section className="market-intro" aria-labelledby="market-title"><div>
 <p className="market-location"><Icon name="pin" size={17}/> WESTERN CAPE SPECIALS</p>
 <h1 id="market-title">IAG Cape Town<br/><span className="market-title-accent">Deals &amp; Discounts</span></h1>
 <p>Compare grocery specials across stores before you leave home.</p></div>
 <div className="market-coverage" aria-label="Catalogue coverage"><div><strong>{status==='ready'?active.length:'–'}</strong><span>current offers</span></div><div><strong>{status==='ready'?shops.length:'–'}</strong><span>retailers</span></div></div></section>
 <nav className="market-depts" aria-label="Grocery departments">{departments.map(d=><button className={department===d.name?'selected':''} key={d.name} onClick={()=>{setDepartment(department===d.name?'':d.name);setFilter('');setLimit(20);}} aria-pressed={department===d.name}><span><Icon name={d.icon}/></span>{d.name}</button>)}</nav>
 <section className="market-stores" aria-label="Filter by store"><strong>Shop by retailer</strong><div><button aria-pressed={!shop} onClick={()=>{setShop('');setLimit(20);}}>All stores</button>{shops.map(([name])=><button aria-label={name} aria-pressed={shop===name} key={name} onClick={()=>{setShop(shop===name?'':name);setLimit(20);}}><ShopMark shop={name}/></button>)}</div></section>
 <section id="offers" aria-labelledby="offers-title" className="market-offers">
 <div className="market-results"><div><p className="market-eyebrow">THE GROCERY CATALOGUE</p><h2 id="offers-title">{search.trim()? 'Search results':filter||department||'This week’s specials'}</h2><p role="status">{status==='loading'?'Checking catalogue…':status==='unavailable'?'Catalogue unavailable':`${groups.length} ${groups.length===1?'product':'products'} · ${matched.length} ${matched.length===1?'offer':'offers'}`}</p></div>
 <div className="market-tools"><label><span className="market-sr">Category</span><select value={filter} onChange={e=>{setFilter(e.target.value as Category|'');setDepartment('');setLimit(20);}}><option value="">All categories</option>{CATEGORIES.filter(c=>active.some(o=>o.category===c)).map(c=><option key={c}>{c}</option>)}</select></label><label><span className="market-sr">Sort offers</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="price">Lowest per pack</option><option value="stores">Most stores</option><option value="ending">Ending soon</option></select></label></div></div>
 {status==='ready'&&matches.length>0&&<p className="family-highlight">{ticks(matches.length)} for your usual groceries. <button type="button" className="btn btn-secondary" onClick={()=>{clear();setOnly(!only);}}>{only?'Show all offers':'Show my matches'}</button></p>}
 {status==='unavailable'&&<p className="family-highlight">Prices could not be checked. Your budget still works. Use the retailer catalogues below.</p>}
 <p className="market-source-note">Advertised Western Cape specials, not live stock or till prices. Check the branch and offer terms before travelling.</p>
 <div className="market-grid">{groups.slice(0,limit).map(({key,items,all})=>{const o=items[0], photo=exactPackPhoto(o), count=new Set(all.map(x=>x.shop)).size, open=expanded===key;
 const logo=<ShopMark shop={o.shop}/>;
 return <article className={`market-product${photo?'':' market-text-product'}`} key={key}>
 <div className="market-image">{photo?<img src={base+'pack-photos/'+photo.file} alt={`${o.title}, ${o.size}`} width={240} height={175} loading="lazy"/>:
 <a href={o.source} target="_blank" rel="noreferrer" className="market-photo-link"><Icon name="bag" size={32}/>View retailer photo<small>Catalogue p. {o.cataloguePage}</small></a>}
 {count>1&&<span className="market-compare-tag">{count} stores</span>}</div>
 <div className="market-detail"><div className="market-brand-row" aria-label={`Featured offer from ${o.shop}`}>{logo}</div><p className="market-label">{o.category} <span>· {o.size}</span></p><h3>{o.title}</h3>
 <div className="market-cost"><div>{o.count>1&&<small className="market-unit">{money(Math.round(unit(o)))} per pack</small>}<strong>{money(o.price)}</strong><small>{o.count>1?` / ${o.count} packs`:' each'}</small></div></div>
 {count>1&&<div className="market-mini-compare" aria-label="Compared store prices">{[...new Map([...all].reverse().map(x=>[x.shop,x])).values()].sort(byPrice).slice(0,3).map(x=><div key={x.shop} className="market-compare-row"><ShopMark shop={x.shop}/><div className="market-compare-amount"><b>{money(x.price)}{x.count>1?` / ${x.count}`:''}</b>{x.loyalty&&<small>Card needed</small>}</div></div>)}</div>}
 <p className="market-terms">{o.loyalty?<b>{o.loyalty}</b>:o.count>1?<b>Multi-buy required</b>:'Advertised offer'} <span>· Ends {shortDate(o.to)}</span></p>
 <div className="market-card-actions"><button type="button" className="market-offer-toggle" onClick={()=>setExpanded(open?'':key)} aria-expanded={open}>{open?'Hide details':count>1?'Compare stores':'Offer details'}<Icon name="arrow" size={15}/></button><button type="button" className="market-add" disabled={busy||account==='checking'} onClick={()=>change(o,o.count)} aria-label={`Add ${o.count} pack(s) of ${o.title} to basket`}><Icon name="plus" size={17}/></button></div>
 {open&&<div className="market-expanded">{all.map(x=><div key={x.id}><div><ShopMark shop={x.shop}/><strong>{money(x.price)}{x.count>1?` / ${x.count}`:''}</strong></div><small>{x.loyalty?`${x.loyalty} required. `:''}{x.scope}</small><a href={x.source} rel="noreferrer" target="_blank">View source · p. {x.cataloguePage}</a>{x.id!==o.id&&<button type="button" disabled={busy||account==='checking'} onClick={()=>change(x,x.count)}>Add offer</button>}</div>)}
 {photo&&<small>Pack photo: <a href={`https://world.openfoodfacts.org/product/${photo.barcode}`} target="_blank" rel="noreferrer">{photo.credit} / Open Food Facts</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a></small>}
 {privateView&&<button className="btn btn-secondary" type="button" disabled={busy||(!h.watch.some(p=>packKey(p)===key)&&h.watch.length>=100)} aria-pressed={h.watch.some(p=>packKey(p)===key)} onClick={()=>update(v=>({...v,watch:v.watch.some(p=>packKey(p)===key)?v.watch.filter(p=>packKey(p)!==key):[...v.watch,{title:o.title,size:o.size}]}))}>{h.watch.some(p=>packKey(p)===key)?'Watching this pack':'Watch this exact pack'}</button>}</div>}</div>
 </article>;})}</div>
 {status==='ready'&&!groups.length&&<div className="market-empty"><h3>{active.length?'No offers match these filters':'No current offers in this edition'}</h3>{active.length?<button type="button" className="btn btn-secondary" onClick={clear}>Clear filters</button>:<p>Check retailer catalogues for the newest specials.</p>}</div>}
 {groups.length>limit&&<button type="button" className="market-load" onClick={()=>setLimit(limit+20)}>Show more products</button>}
 <p className="market-source-note">Official retailer catalogues · links remain available even when no prices are confirmed.</p>
 <p className="family-links">{retailers.map(([s,u])=><a key={s} href={u} target="_blank" rel="noreferrer">{s} catalogues</a>)}</p>
 {sourceHealth.length>0&&<details className="family-note"><summary>Automatic catalogue checks</summary><ul>{sourceHealth.map(x=><li key={x.shop}>{x.shop}: {x.checkedAt?new Intl.DateTimeFormat('en-ZA',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Johannesburg'}).format(new Date(x.checkedAt)):'Not checked yet'} · {x.state==='verified'?'Supported source verified':x.state==='review'?'New prices not confirmed':x.state==='unavailable'?'Source unavailable':'Awaiting check'} · {x.offers} current offers</li>)}</ul></details>}</section>
 <section className="family-panel" id="basket"><h2>Planned basket</h2><p className="family-note">This is an estimate, not a purchase. Loyalty deals are excluded until you confirm you have the card.</p>
 {!lines.length&&<p>No items added.</p>}{lines.map(line=>{const {id,title,size,shop,quantity:n,o,q}=line, listed=h.monthlyItems.some(item=>item.pack&&packKey(item.pack)===packKey(line));return <div className="family-row family-basket-row" key={id}>
 <span><strong>{title}</strong> · {size} · {n} {n===1?'pack':'packs'}<br/><small>{shop} · {q?money(q.paid):o?'Not included in total':status!=='ready'?'Price not checked':'Offer no longer current'}</small></span>
 <div className="family-actions">{o?<><button type="button" disabled={busy} className="btn btn-secondary" aria-label={`Remove ${o.count} packs of ${title}`} onClick={()=>change(o,-o.count)}>−</button><button type="button" disabled={busy||n+o.count>100} className="btn btn-secondary" aria-label={`Add ${o.count} packs of ${title}`} onClick={()=>change(o,o.count)}>+</button></>:<button type="button" disabled={busy} className="btn btn-secondary" onClick={()=>removeBasket(id)}>Remove</button>}
 {privateView&&<button type="button" className="btn btn-secondary" disabled={busy||listed||h.monthlyItems.length>=200} onClick={()=>addMonthlyFromBasket(line)}>{listed?'On monthly list':'Add to monthly list'}</button>}</div>
 </div>;})}
 {[...new Set(lines.map(l=>l.o?.loyalty).filter((x):x is string=>!!x))].map(c=><label className="family-check" key={c}><input type="checkbox" checked={cards.includes(c)} disabled={busy} onChange={()=>{const next=cards.includes(c)?cards.filter(x=>x!==c):[...cards,c];if(privateView)update(v=>({...v,cards:next}));else setGuestCards(next);}}/> I have {c}</label>)}
 <p className="family-total">{lines.length>0&&!lines.some(l=>l.q)?'No current eligible prices for these items':`Eligible offer total: ${money(total)}`}{lines.some(l=>!l.q)&&` · ${lines.filter(l=>!l.q).length} unpriced ${lines.filter(l=>!l.q).length===1?'line':'lines'} excluded`}</p>
 {privateView?<><p className="family-note" role="status">{busy?'Saving to your account…':dirty?saveFailed?'Not saved. Retry in Household budget.':'Changes waiting to save.':'Your basket is saved to your account.'}</p>
 {guestBasket.some(line=>!basket.some(saved=>saved.id===line.id))&&<button type="button" className="btn btn-secondary" disabled={busy} onClick={addGuestBasket}>Copy this device’s guest basket</button>}</>:account!=='checking'&&<p className="family-note">{guestStorageError?'This browser could not save your basket.':<>Guest baskets stay on this device. <a href="#budget">Sign in</a> to keep a private basket across devices.</>}</p>}</section>
  {account==='checking'?<section className="family-panel" id="budget"><p role="status">Checking household access…</p></section>:!privateView?<Account onSignIn={loadAccount} unavailable={account==='unavailable'}/>:<section className="family-panel" id="budget"><h2>Household budget</h2><p className="family-note">This is your private account. Nothing is shared with the church or other households.</p>
 <div className="family-actions">{dirty&&<button type="button" className="btn btn-primary" disabled={busy} onClick={()=>void saveAccount()}>{busy?'Saving…':saveFailed?'Retry saving':'Save now'}</button>}<button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>void signOut()}>Sign out</button><span role="status">{busy?'Saving…':dirty?saveFailed?'Not saved':'Changes waiting to save':'All changes saved'}</span></div>
 <p role="status">{notice}</p>
 <fieldset disabled={busy} className="family-private-fields">
 <div className="family-grid family-budget"><div>
 <label className="family-month">Budget month <input type="month" value={month} onChange={e=>/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)&&setMonth(e.target.value)}/></label>
 <form className="family-form" onSubmit={e=>{e.preventDefault();const n=cents(budget);if(n===null){setNotice('Enter a valid rand amount.');return;}if(!(month in h.monthlyLimits)&&Object.keys(h.monthlyLimits).length>=240){setNotice('Your monthly limit history is full.');return;}update(v=>({...v,monthlyLimits:{...v.monthlyLimits,[month]:n}}));}}>
 <label>Monthly limit (R)<input required inputMode="decimal" value={budget} onChange={e=>setBudget(e.target.value)}/></label><button className="btn btn-primary">Set monthly budget</button></form>
 <div className="family-metrics"><p>Budget limit <strong>{budgetForMonth?money(budgetForMonth):'Not set'}</strong></p><p>Recorded spend <strong>{money(totals.spent)}</strong></p><p>{budgetForMonth&&totals.spent>budgetForMonth?'Over budget':'Budget left'} <strong>{budgetForMonth?money(Math.abs(budgetForMonth-totals.spent)):'—'}</strong></p><p>Recorded savings <strong>{money(totals.saved)}</strong></p></div></div>
 <div><h3>My usual groceries</h3><p className="family-note">Choose your family’s regular groceries. Matching specials appear here and on the offers board when you open the app.</p><div className="family-tags">{CATEGORIES.map(c=><button type="button" key={c} aria-pressed={h.usual.includes(c)} className={`btn ${h.usual.includes(c)?'btn-primary':'btn-secondary'}`} onClick={()=>toggle(c)}>{c}</button>)}</div>{h.watch.length>0&&<><h4>Watched products</h4>{h.watch.map(p=><div className="family-row" key={packKey(p)}><span>{p.title} · {p.size}</span><button type="button" className="btn btn-secondary" aria-label={`Stop watching ${p.title}, ${p.size}`} onClick={()=>update(v=>({...v,watch:v.watch.filter(x=>packKey(p)!==packKey(x))}))}>Remove</button></div>)}</>}</div></div>
 <section className="family-monthly" aria-labelledby="monthly-list-title"><h3 id="monthly-list-title">Monthly grocery list</h3><p className="family-note">Keep a reusable list of what your household buys each month, even when it isn’t on special. Estimates are separate from what you actually spend.</p>
 <form className="family-form" onSubmit={saveMonthlyItem}>
 <label>Grocery item<input required maxLength={140} value={itemLabel} onChange={e=>setItemLabel(e.target.value)}/></label>
 <label>Quantity per month<input required type="number" min="1" max="999" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
 <label>Estimated price each (R), optional<input inputMode="decimal" value={estimate} onChange={e=>setEstimate(e.target.value)}/></label>
 <button className="btn btn-primary">{editing?'Save item':'Add monthly item'}</button>{editing&&<button type="button" className="btn btn-secondary" onClick={clearItemForm}>Cancel</button>}</form>
 {!h.monthlyItems.length&&<p className="family-note">No monthly items yet. Add one above or copy an item from your planned basket.</p>}
 {h.monthlyItems.map(item=><div className="family-row family-basket-row" key={item.id}><span><strong>{item.label}</strong><br/><small>{item.quantity} per month · {item.estimate===null?'No estimate':money(item.estimate*item.quantity)}</small></span>
 <div className="family-actions"><button type="button" className="btn btn-secondary" aria-label={`Edit ${item.label}`} onClick={()=>{setEditing(item.id);setItemLabel(item.label);setQuantity(String(item.quantity));setEstimate(item.estimate===null?'':(item.estimate/100).toFixed(2));document.getElementById('monthly-list-title')?.scrollIntoView({block:'start'});}}>Edit</button><button type="button" className="btn btn-secondary" aria-label={`Remove ${item.label} from monthly list`} onClick={()=>{update(v=>({...v,monthlyItems:v.monthlyItems.filter(row=>row.id!==item.id)}));if(editing===item.id)clearItemForm();}}>Remove</button></div></div>)}
 {h.monthlyItems.length>0&&<p className="family-total">Estimated monthly cost: {money(plan)}{h.monthlyItems.some(i=>i.estimate===null)&&' · unpriced items excluded'}{budgetForMonth>0&&plan>budgetForMonth&&` · ${money(plan-budgetForMonth)} over this month’s limit`}</p>}</section>
 <h3>Record what you actually paid</h3><form className="family-form" onSubmit={savePurchase}>
 <label>Item or shop visit<input required maxLength={140} value={label} onChange={e=>setLabel(e.target.value)}/></label><label>Purchase date<input type="date" required value={date} max={day} onChange={e=>setDate(e.target.value)}/></label>
 <label>Amount paid (R)<input required inputMode="decimal" value={paid} onChange={e=>setPaid(e.target.value)}/></label><label>Comparable regular total (R), optional<input inputMode="decimal" value={baseline} onChange={e=>setBaseline(e.target.value)}/></label><button className="btn btn-primary">Record purchase</button></form>
 <p className="family-note">Enter a regular total only if you know what the same items and quantities normally cost. Unknown comparisons do not count as savings.</p>
 {h.purchases.filter(p=>p.date.startsWith(month+'-')).sort((a,b)=>b.date.localeCompare(a.date)).map(p=><div className="family-row" key={p.id}><span>{p.label} · {p.date} · {money(p.paid)}</span><button className="btn btn-secondary" aria-label={`Remove purchase ${p.label}`} onClick={()=>update(v=>({...v,purchases:v.purchases.filter(x=>x.id!==p.id)}))}>Remove</button></div>)}
 <details><summary>Backup &amp; privacy</summary><p>Backups contain your household entries in plain text. Keep them somewhere private.</p><div className="family-actions"><button className="btn btn-secondary" onClick={exportData}>Download backup</button><label className="family-month">Replace with a backup <input type="file" accept=".json,application/json" onChange={e=>{void importData(e.target.files?.[0]);e.target.value='';}}/></label><button className="btn btn-secondary" onClick={()=>setReset(!reset)}>Clear household data</button></div>
 {reset&&<p>Clear your household entries and preferences? This clears your account basket, monthly list, budgets, purchases and preferences. <button className="btn btn-secondary" onClick={()=>{update(()=>EMPTY);setBudget('');clearItemForm();setReset(false);}}>Yes, clear data</button></p>}</details></fieldset></section>}
 </main><footer className="market-footer"><div className="family-wrap">IAG Cape Town Grocery Deals · Independent of the retailers listed.</div></footer></>;
}
const ticks=(n:number)=>`${n} current ${n===1?'offer':'offers'}`;


