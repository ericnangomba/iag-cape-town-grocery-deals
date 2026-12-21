import {useEffect,useState} from 'react';
import { Account,apiJson } from './Account';
import {exactPackPhoto} from './lib/packPhotos';
import {CATEGORIES,EMPTY,activeOffers,cents,localDay,money,monthly,quote,restore,validateOffers,matchesHousehold,packKey} from './lib/household';
import type {Category,Offer,Purchase} from './lib/household';
const base=import.meta.env.BASE_URL;
const retailers=[['Checkers','https://www.checkers.co.za/specials'],['Shoprite','https://www.shoprite.co.za/specials'],['Pick n Pay','https://www.pnp.co.za/catalogues']];
export function App(){
 const [h,setH]=useState(EMPTY),[revision,setRevision]=useState<number|null>(null),[account,setAccount]=useState<'checking'|'guest'|'unavailable'|'private'>('checking'),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const [guestCards,setGuestCards]=useState<string[]>([]);
 const [offers,setOffers]=useState<Offer[]>([]),[status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading');
 const [day,setDay]=useState(localDay),[month,setMonth]=useState(localDay().slice(0,7));
 const [filter,setFilter]=useState<Category|''>(''),[shop,setShop]=useState(''),[only,setOnly]=useState(false),[search,setSearch]=useState('');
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
 const visible=active.filter(o=>(!filter||o.category===filter)&&(!shop||o.shop===shop)&&(!only||matchesHousehold(o,h))&&(!search.trim()||[o.title,o.size,o.category].join(' ').toLowerCase().includes(search.trim().toLowerCase())));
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
 return <><header className="family-hero"><div className="family-wrap brand-block"><p className="family-kicker">IAG · CAPE TOWN</p><h1>Grocery Deals &amp; Discounts</h1><p className="brand-sub">Plan the family shop. Compare verified offers. Keep more of your grocery budget.</p><nav aria-label="Main navigation"><a className="btn btn-primary" href="#offers">See offers</a><a className="btn family-outline" href="#budget">Household budget</a></nav></div></header>
 <main className="family-wrap"><section id="offers" aria-labelledby="offers-title"><div className="family-heading"><div><span className="panel-kicker">Western Cape · in-store</span><h2 id="offers-title">Grocery offers</h2></div><span role="status">{status==='ready'?ticks(active.length):status==='loading'?'Checking catalogue…':'Catalogue unavailable'}</span></div>
 <p className="family-note">Prices come from dated retailer catalogues, not live stock or till prices. Check your branch, the terms and the expiry before travelling.</p>
 {status==='ready'&&matches.length>0&&<p className="family-highlight" role="status">{ticks(matches.length)} for your usual groceries. <button type="button" className="btn btn-secondary" onClick={()=>{setFilter('');setShop('');setSearch('');setOnly(!only);}}>{only?'Show all offers':'Show my matches'}</button></p>}
 {status==='unavailable'&&<p className="family-highlight" role="status">Prices could not be checked. Your budget still works. Use the retailer catalogues below for current offers.</p>}
 <div className="family-filters"><label>Find a grocery item <input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Category <select value={filter} onChange={e=>setFilter(e.target.value as Category|'')}><option value="">All categories</option>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label><label>Retailer <select value={shop} onChange={e=>setShop(e.target.value)}><option value="">All retailers</option>{retailers.map(([s])=><option key={s}>{s}</option>)}</select></label></div>
 <div className="family-grid">{visible.map(o=>{const photo=exactPackPhoto(o);return <article className="family-card" key={o.id}>{photo&&<figure className="family-pack"><img src={base+'pack-photos/'+photo.file} alt={`${photo.title}, ${photo.size}, actual retail pack`} loading="lazy" width={400} height={260}/><figcaption>Pack photo: <a href={`https://world.openfoodfacts.org/product/${photo.barcode}`} target="_blank" rel="noreferrer">{photo.credit} via Open Food Facts</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a></figcaption></figure>}<p className="panel-kicker">{o.shop} · {o.category}</p><h3>{o.title}</h3><p>{o.size}</p><p className="family-price">{money(o.price)} <small>{o.count===1?'each':`for ${o.count} packs`}</small></p>
 <p>{o.loyalty?`${o.loyalty} required`:'See catalogue terms'} · Ends <time dateTime={o.to}>{o.to}</time></p>{o.reference!==null&&<p>Retailer-advertised saving: {money(o.reference-o.price)} {o.count>1?'per offer group':'per pack'}</p>}<p className="family-note">{o.scope}</p><div className="family-actions"><a href={o.source} target="_blank" rel="noreferrer" aria-label={`See the real pack photo of ${o.title}, ${o.size}, in the retailer catalogue on page ${o.cataloguePage}`}>See pack photo · p. {o.cataloguePage}</a><button type="button" className="btn btn-primary" onClick={()=>change(o.id,o.count)}>Add {o.count===1?'to basket':`${o.count} packs`}</button>{privateView&&<button className="btn btn-secondary" type="button" disabled={busy||(!h.watch.some(p=>packKey(p)===packKey(o))&&h.watch.length>=100)} aria-pressed={h.watch.some(p=>packKey(p)===packKey(o))} onClick={()=>update(v=>({...v,watch:v.watch.some(p=>packKey(p)===packKey(o))?v.watch.filter(p=>packKey(p)!==packKey(o)):[...v.watch,{title:o.title,size:o.size}]}))}>{h.watch.some(p=>packKey(p)===packKey(o))?'Watching this pack':'Watch this exact pack'}</button>}</div></article>;})}</div>
 {status==='ready'&&!visible.length&&<p>No current offers match. Try another filter or check a retailer directly.</p>}
 <p className="family-links">{retailers.map(([s,u])=><a key={s} href={u} target="_blank" rel="noreferrer">{s} catalogues</a>)}</p></section>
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
 </main><footer className="family-wrap family-note">IAG Cape Town Grocery Deals &amp; Discounts · Independent of the retailers listed.</footer></>;
}
const ticks=(n:number)=>`${n} current ${n===1?'offer':'offers'}`;
