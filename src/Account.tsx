import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';

const api=import.meta.env.BASE_URL+'api/';
export async function apiJson(path:string,method='GET',payload?:unknown) {
 const r=await fetch(api+path,{method,credentials:'same-origin',cache:'no-store',
   headers:payload===undefined?undefined:{'Content-Type':'application/json'},body:payload===undefined?undefined:JSON.stringify(payload),
   signal:AbortSignal.timeout(12_000)});
 const data=await r.json().catch(()=>({}));
 return {status:r.status,ok:r.ok,data};
}
type Mode='signin'|'signup'|'forgot'|'verify'|'reset';
const params=new URLSearchParams(window.location.search);
const initialReset=params.get('account')==='reset'?params.get('token'):null;
const resetError=params.get('account')==='reset'&&!initialReset;
export function Account({onSignIn,unavailable}:{onSignIn:()=>Promise<boolean>;unavailable:boolean}){
 const [mode,setMode]=useState<Mode>(initialReset?'reset':'signin'),[token,setToken]=useState(initialReset),[email,setEmail]=useState(''),[password,setPassword]=useState('');
 const [name,setName]=useState(''),[notice,setNotice]=useState(resetError?'That reset link is invalid or expired. Request a new one.':''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  if(params.has('account')) {
   history.replaceState(null,'',location.pathname+'#budget');
   document.getElementById('budget')?.scrollIntoView();
  }
 },[]);
 function select(next:Mode){setPassword('');setNotice('');setMode(next);}
 async function submit(e:FormEvent<HTMLFormElement>) {
  e.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{
   let result;
   const address=email.trim().toLowerCase();
   if(mode==='signin')result=await apiJson('auth/sign-in/email','POST',{email:address,password});
   else if(mode==='signup')result=await apiJson('auth/sign-up/email','POST',{name:name.trim(),email:address,password});
   else if(mode==='forgot')result=await apiJson('auth/request-password-reset','POST',{email:address});
   else if(mode==='verify')result=await apiJson('auth/send-verification-email','POST',{email:address});
   else result=await apiJson('auth/reset-password','POST',{token,newPassword:password});
   if(result.ok){
    setPassword('');
    if(mode==='signin'){if(!await onSignIn())setNotice('You signed in, but the household could not load. Try refreshing.');}
    if(mode==='signup'||mode==='verify'){setMode('signin');setNotice('Check your inbox for a verification link. If you already have a verified account, sign in instead.');}
    if(mode==='forgot'){setMode('signin');setNotice('If the address has an account, we’ll email a reset link.');}
    if(mode==='reset'){setToken(null);setMode('signin');setNotice('Password updated. Sign in with the new password.');}
   }else if(result.status===429)setNotice('Too many attempts. Wait a few minutes and try again.');
   else if(result.status>=500)setNotice('Accounts are temporarily unavailable. You can still compare offers.');
   else if(mode==='signin')setNotice(result.data.code==='EMAIL_NOT_VERIFIED'?'Verify your email before signing in. You can request a new link below.':'Could not sign in. Check your email and password.');
   else if(mode==='reset')setNotice('This link could not reset your password. It may have expired.');
   else if(mode==='forgot'||mode==='verify')setNotice('If the address is eligible, check your inbox for an email.');
   else setNotice('Could not create the account. Check your details and try again.');
  }catch{setNotice('Accounts are temporarily unavailable. You can still compare offers.');}
  finally{setBusy(false);}
 }
 return <section className="family-panel" id="budget"><h2>Household budget &amp; grocery tracking</h2>
  <p>Sign in to save your budget, usual groceries and purchase history privately. Everyone can compare prices and plan a basket without an account.</p>
  {unavailable&&<p role="status">The account service could not be reached. Guest price comparison is still available.</p>}
  <form className="family-form" onSubmit={submit}>
   {mode==='signup'&&<label>Household display name<input required minLength={1} maxLength={80} autoComplete="nickname" value={name} onChange={e=>setName(e.target.value)}/></label>}
   {mode!=='reset'&&<label>Email<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
   {(mode==='signin'||mode==='signup'||mode==='reset')&&<label>{mode==='reset'?'New password':'Password'}<input type="password" required minLength={mode==='signin'?1:12} maxLength={128} autoComplete={mode==='signin'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
   <button className="btn btn-primary" disabled={busy}>{busy?'Please wait…':({signin:'Sign in',signup:'Create account',forgot:'Email reset link',verify:'Email verification link',reset:'Set new password'})[mode]}</button>
  </form>
  {(mode==='signup'||mode==='reset')&&<p className="family-note">Use at least 12 characters.</p>}
  <div className="family-actions">
   {mode!=='signin'&&<button className="btn btn-secondary" onClick={()=>select('signin')}>Back to sign in</button>}
   {mode==='signin'&&<><button className="btn btn-secondary" onClick={()=>select('signup')}>Sign up</button><button className="btn btn-secondary" onClick={()=>select('forgot')}>Forgot password?</button><button className="btn btn-secondary" onClick={()=>select('verify')}>Resend verification</button></>}
  </div><p role="status">{notice}</p>
 </section>;
}
