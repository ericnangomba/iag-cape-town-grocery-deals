import {useEffect,useState} from 'react';
import { Account,apiJson } from './Account';
import {exactPackPhoto} from './lib/packPhotos';
import {CATEGORIES,EMPTY,activeOffers,cents,localDay,money,monthly,quote,restore,validateOffers,matchesHousehold,packKey} from './lib/household';
import type {Category,Offer,Purchase} from './lib/household';
const base=import.meta.env.BASE_URL;
const retailers = [
 ['Shoprite','https://www.shoprite.co.za/specials','shoprite'],
 ['Checkers','https://www.checkers.co.za/specials','checkers'],
 ['SPAR','https://www.spar.co.za/regional-specials/WC','spar'],
 ['Makro','https://www.makro.co.za/','makro'],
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

export function App(){
 const [h,setH]=useState(EMPTY),[revision,setRevision]=useState<number|null>(null),[account,setAccount]=useState<'checking'|'guest'|'unavailable'|'private'>('checking'),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const [guestCards,setGuestCards]=useState<string[]>([]);
 const [offers,setOffers]=useState<Offer[]>([]),[status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading');
 const [day,setDay]=useState(localDay),[month,setMonth]=useState(localDay().slice(0,7));
 const [filter,setFilter]=useState<Category|''>(''),[shop,setShop]=useState(''),[only,setOnly]=useState(false),[search,setSearch]=useState('');
 const [department,setDepartment]=useState(''),[sort,setSort]=useState('featured'),[limit,setLimit]=useState(20),[expanded,setExpanded]=useState('');
 const [basket,setBasket]=useState<Record<string,number>>({});
 const [budget,setBudget]=useState('');
 const [label,setLabel]=useState(''),[date,setDate]=useState(localDay),[paid,setPaid]=useState(''),[baseline,setBaseline]=useState('');
 const [notice,setNotice]=useState(''),[reset,setReset]=useState(false);
 function update(fn:(previous:typeof EMPTY)=>typeof EMPTY){setH(fn);setDirty(true);}
 async function loadAccount(){
  try{const r=await apiJson('household');
   if(r.status===401){setAccount('guest');setH(EMPTY);setRevision(null);return false;}
   if(!r.ok||!Number.isSafeInteger(r.data.revision)){setAccount('unavailable');return false;}
   const next=restore(r.data.household);setH(next);setRevision(r.data.revision);setBudget(next.budget?(next.budget/100).toFixed(2):'');setDirty(false);setAccount('private');return true;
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
   if(!r.ok){setNotice(r.data.error??'Your changes could not be saved. Try again.');return;}
   setRevision(r.data.revision);setDirty(false);setNotice('Saved to your household account.');
  }catch{setNotice('Your changes are not saved. Reconnect and retry.');}
  finally{setBusy(false);}
 }
 async function signOut(){
  if(dirty&&!window.confirm('You have unsaved household changes. Sign out and discard them?'))return;
  try{setBusy(true);const r=await apiJson('auth/sign-out','POST',{});
   if(!r.ok)throw Error();setAccount('guest');setH(EMPTY);setRevision(null);setDirty(false);setBudget('');setLabel('');setPaid('');setBaseline('');setNotice('');setReset(false);setGuestCards([]);setOnly(false);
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
       const v=validateOffers(await res.json());if(live&&req===ac){setOffers(v);setStatus('ready');}
     }catch{if(live&&req===ac){setOffers([]);setStatus('unavailable');}}
     finally{window.clearTimeout(timeout);}
   }
   function offline(){req?.abort();req=undefined;setDay(localDay());setOffers([]);setStatus('unavailable');}
   const tick=window.setInterval(()=>{setDay(localDay());},15_000);
   const refreshTimer=window.setInterval(refresh,300_000);
   window.addEventListener('online',refresh);window.addEventListener('offline',offline); window.addEventListener('focus',refresh);
   void refresh();return()=>{live=false;req?.abort();window.clearInterval(tick);window.clearInterval(refreshTimer);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);window.removeEventListener('offline',offline);};
 },[]);
 const privateView=account==='private';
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
 const basketCount=Object.values(basket).reduce((sum,n)=>sum+n,0);
 function clear(){setSearch('');setDepartment('');setFilter('');setShop('');setOnly(false);setLimit(20);}
 const lines=Object.entries(basket).map(([id,n])=>{const o=active.find(d=>d.id===id);return {id,n,o,q:o?quote(o,n,!o.loyalty||cards.includes(o.loyalty)):null};});
 const total=lines.reduce((s,l)=>s+(l.q?.paid??0),0);
 const totals=monthly(h,month);
 function change(id:string,delta:number){setBasket(b=>{const n=(b[id]??0)+delta;const copy={...b};if(n<=0)delete copy[id];else if(n<=100)copy[id]=n;return copy;});}
 function toggle(category:Category){update(v=>({...v,usual:v.usual.includes(category)?v.usual.filter(x=>x!==category):[...v.usual,category]}));}
 function savePurchase(e:React.FormEvent){e.preventDefault();const actual=cents(paid),reference=baseline.trim()===''?null:cents(baseline);
   if(actual===null||actual<=0||(baseline.trim()!==''&&reference===null)||!label.trim()||date>day||h.purchases.length>=2000){setNotice('Check the purchase details. If your history is full, export it before deleting older entries.');return;}
   const p:Purchase={id:crypto.randomUUID(),date,label:label.trim(),paid:actual,baseline:reference};
   update(v=>({...v,purchases:[p,...v.purchases]}));setMonth(date.slice(0,7));setLabel('');setPaid('');setBaseline('');setNotice('Purchase added. Save changes to keep it in your account.');
 }
 function exportData(){const url=URL.createObjectURL(new Blob([JSON.stringify(h,null,2)],{type:'application/json'})); const a=document.createElement('a');a.href=url;a.download='household-grocery-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function importData(file:File|undefined){if(!file)return;try{
   if(file.size>1_500_000)throw Error();
   const obj=JSON.parse(await file.text());
   if(!obj||!Array.isArray(obj.usual)||!Array.isArray(obj.purchases)||!Array.isArray(obj.cards)||!Number.isInteger(obj.budget))throw Error();
   const normalized=restore(obj);if(normalized.purchases.length!==obj.purchases.length)throw Error();
   update(()=>normalized);setBudget(normalized.budget?(normalized.budget/100).toFixed(2):'');setNotice('Backup loaded. Save changes to keep it in your account.');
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
 <div className="market-card-actions"><button type="button" className="market-offer-toggle" onClick={()=>setExpanded(open?'':key)} aria-expanded={open}>{open?'Hide details':count>1?'Compare stores':'Offer details'}<Icon name="arrow" size={15}/></button><button type="button" className="market-add" onClick={()=>change(o.id,o.count)} aria-label={`Add ${o.count} pack(s) of ${o.title} to basket`}><Icon name="plus" size={17}/></button></div>
 {open&&<div className="market-expanded">{all.map(x=><div key={x.id}><div><ShopMark shop={x.shop}/><strong>{money(x.price)}{x.count>1?` / ${x.count}`:''}</strong></div><small>{x.loyalty?`${x.loyalty} required. `:''}{x.scope}</small><a href={x.source} rel="noreferrer" target="_blank">View source · p. {x.cataloguePage}</a>{x.id!==o.id&&<button type="button" onClick={()=>change(x.id,x.count)}>Add offer</button>}</div>)}
 {photo&&<small>Pack photo: <a href={`https://world.openfoodfacts.org/product/${photo.barcode}`} target="_blank" rel="noreferrer">{photo.credit} / Open Food Facts</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a></small>}
 {privateView&&<button className="btn btn-secondary" type="button" disabled={busy||(!h.watch.some(p=>packKey(p)===key)&&h.watch.length>=100)} aria-pressed={h.watch.some(p=>packKey(p)===key)} onClick={()=>update(v=>({...v,watch:v.watch.some(p=>packKey(p)===key)?v.watch.filter(p=>packKey(p)!==key):[...v.watch,{title:o.title,size:o.size}]}))}>{h.watch.some(p=>packKey(p)===key)?'Watching this pack':'Watch this exact pack'}</button>}</div>}</div>
 </article>;})}</div>
 {status==='ready'&&!groups.length&&<div className="market-empty"><h3>{active.length?'No offers match these filters':'No current offers in this edition'}</h3>{active.length?<button type="button" className="btn btn-secondary" onClick={clear}>Clear filters</button>:<p>Check retailer catalogues for the newest specials.</p>}</div>}
 {groups.length>limit&&<button type="button" className="market-load" onClick={()=>setLimit(limit+20)}>Show more products</button>}
 <p className="family-links">{shops.map(([s,u])=><a key={s} href={u} target="_blank" rel="noreferrer">{s} catalogues</a>)}</p></section>
 <section className="family-panel" id="basket"><h2>Planned basket</h2><p className="family-note">This is an estimate, not a purchase. Loyalty deals are excluded until you confirm you have the card.</p>
 {!lines.length&&<p>No items added.</p>}{lines.map(({id,n,o,q})=><div className="family-row" key={id}>{o?<><span>{o.title} · {n} {n===1?'pack':'packs'}<br/><small>{o.shop} · {q?money(q.paid):'Not included in total'}</small></span><div className="family-actions"><button className="btn btn-secondary" aria-label={`Remove ${o.count} packs of ${o.title}`} onClick={()=>change(id,-o.count)}>−</button><button className="btn btn-secondary" aria-label={`Add ${o.count} packs of ${o.title}`} onClick={()=>change(id,o.count)}>+</button></div></>:<><span>Offer no longer available. Excluded from total.</span><button className="btn btn-secondary" onClick={()=>change(id,-n)}>Remove</button></>}</div>)}
 {[...new Set(lines.map(l=>l.o?.loyalty).filter((x):x is string=>!!x))].map(c=><label className="family-check" key={c}><input type="checkbox" checked={cards.includes(c)} disabled={busy} onChange={()=>{const next=cards.includes(c)?cards.filter(x=>x!==c):[...cards,c];if(privateView)update(v=>({...v,cards:next}));else setGuestCards(next);}}/> I have {c}</label>)}
 <p className="family-total">Eligible offer total: {money(total)}{lines.some(l=>!l.q)&&' · some items excluded'}</p></section>
  {account==='checking'?<section className="family-panel" id="budget"><p role="status">Checking household access…</p></section>:!privateView?<Account onSignIn={loadAccount} unavailable={account==='unavailable'}/>:<section className="family-panel" id="budget"><h2>Household budget</h2><p className="family-note">This is your private account. Nothing is shared with the church or other households.</p>
 <div className="family-actions"><button type="button" className="btn btn-primary" disabled={!dirty||busy} onClick={()=>void saveAccount()}>{busy?'Please wait…':'Save household changes'}</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>void signOut()}>Sign out</button>{dirty&&<span>Unsaved changes</span>}</div>
 <fieldset disabled={busy} className="family-private-fields">
 <div className="family-grid family-budget"><div><form className="family-form" onSubmit={e=>{e.preventDefault();const n=cents(budget);if(n===null){setNotice('Enter a valid rand amount.');return;}update(v=>({...v,budget:n}));setNotice('Monthly budget set. Save changes to keep it in your account.');}}>
 <label>Monthly limit (R)<input required inputMode="decimal" value={budget} onChange={e=>setBudget(e.target.value)}/></label><button className="btn btn-primary">Set monthly budget</button></form>
 <label className="family-month">Month <input type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)}/></label>
 <p>Recorded spend <strong>{money(totals.spent)}</strong>{h.budget>0&&<> · {totals.spent>h.budget?`${money(totals.spent-h.budget)} over budget`:`${money(h.budget-totals.spent)} left`}</>}</p><p>Recorded savings <strong>{money(totals.saved)}</strong></p></div>
 <div><h3>My usual groceries</h3><p className="family-note">Choose your family’s regular groceries. Matching specials appear here and on the offers board when you open the app.</p><div className="family-tags">{CATEGORIES.map(c=><button type="button" key={c} aria-pressed={h.usual.includes(c)} className={`btn ${h.usual.includes(c)?'btn-primary':'btn-secondary'}`} onClick={()=>toggle(c)}>{c}</button>)}</div>{h.watch.length>0&&<><h4>Watched products</h4>{h.watch.map(p=><div className="family-row" key={packKey(p)}><span>{p.title} · {p.size}</span><button type="button" className="btn btn-secondary" aria-label={`Stop watching ${p.title}, ${p.size}`} onClick={()=>update(v=>({...v,watch:v.watch.filter(x=>packKey(p)!==packKey(x))}))}>Remove</button></div>)}</>}</div></div>
 <h3>Record what you actually paid</h3><form className="family-form" onSubmit={savePurchase}>
 <label>Item or shop visit<input required maxLength={140} value={label} onChange={e=>setLabel(e.target.value)}/></label><label>Purchase date<input type="date" required value={date} max={day} onChange={e=>setDate(e.target.value)}/></label>
 <label>Amount paid (R)<input required inputMode="decimal" value={paid} onChange={e=>setPaid(e.target.value)}/></label><label>Comparable regular total (R), optional<input inputMode="decimal" value={baseline} onChange={e=>setBaseline(e.target.value)}/></label><button className="btn btn-primary">Record purchase</button></form>
 <p className="family-note">Enter a regular total only if you know what the same items and quantities normally cost. Unknown comparisons do not count as savings.</p>
 <p role="status">{notice}</p>
 {h.purchases.filter(p=>p.date.startsWith(month+'-')).sort((a,b)=>b.date.localeCompare(a.date)).map(p=><div className="family-row" key={p.id}><span>{p.label} · {p.date} · {money(p.paid)}</span><button className="btn btn-secondary" aria-label={`Remove purchase ${p.label}`} onClick={()=>update(v=>({...v,purchases:v.purchases.filter(x=>x.id!==p.id)}))}>Remove</button></div>)}
 <details><summary>Backup &amp; privacy</summary><p>Backups contain your household entries in plain text. Keep them somewhere private.</p><div className="family-actions"><button className="btn btn-secondary" onClick={exportData}>Download backup</button><label className="family-month">Replace with a backup <input type="file" accept=".json,application/json" onChange={e=>{void importData(e.target.files?.[0]);e.target.value='';}}/></label><button className="btn btn-secondary" onClick={()=>setReset(!reset)}>Clear household data</button></div>
 {reset&&<p>Clear your household entries and preferences? This change only takes effect after you save. <button className="btn btn-secondary" onClick={()=>{update(()=>EMPTY);setBudget('');setBasket({});setReset(false);setNotice('Household draft cleared. Save changes to clear your account data.');}}>Yes, clear data</button></p>}</details></fieldset></section>}
 </main><footer className="market-footer"><div className="family-wrap">IAG Cape Town Grocery Deals · Independent of the retailers listed.</div></footer></>;
}
const ticks=(n:number)=>`${n} current ${n===1?'offer':'offers'}`;


