import { betterAuth } from 'better-auth';
import { AsyncLocalStorage } from 'node:async_hooks';
export const requestTasks=new AsyncLocalStorage<(work:Promise<void>)=>void>();
import pg from 'pg';

export function config(env=process.env) {
 const { DATABASE_URL, BETTER_AUTH_URL, BETTER_AUTH_SECRET, RESEND_API_KEY, AUTH_MAIL_FROM }=env;
 if(!DATABASE_URL||!BETTER_AUTH_URL||!BETTER_AUTH_SECRET||BETTER_AUTH_SECRET.length<32)throw Error('Account configuration incomplete');
 const origin=new URL(BETTER_AUTH_URL);
 const db=new URL(DATABASE_URL);
 if(origin.origin!==BETTER_AUTH_URL || origin.username || origin.password || !['postgres:','postgresql:'].includes(db.protocol))throw Error('Invalid account configuration');
 if(env.NODE_ENV==='production'&&(origin.protocol!=='https:'||db.searchParams.get('sslmode')!=='verify-full'||!RESEND_API_KEY||!AUTH_MAIL_FROM))throw Error('Production accounts require HTTPS, verified PostgreSQL TLS and mail');
 return {origin:origin.origin,database:DATABASE_URL,secret:BETTER_AUTH_SECRET,mailKey:RESEND_API_KEY,from:AUTH_MAIL_FROM};
}
type Mail = {to:string;subject:string;text:string;link?:string};
type Mailer = (mail:Mail)=>Promise<void>;
export function connect(setting:ReturnType<typeof config>,mailer?:Mailer){
 const pool=new pg.Pool({connectionString:setting.database,max:3,idleTimeoutMillis:15000,connectionTimeoutMillis:5000,statement_timeout:7000});
 pool.on('error',()=>console.error('Idle database connection interrupted'));
 function email(to:string,url:string,reset=false){
   const subject=reset?'Reset your grocery account password':'Verify your grocery account';
   const mail={to,subject,text:`${subject}: ${url}\nIf you did not request this, ignore this message.`};
   const send=async()=>{
     if(mailer){await mailer({...mail,link:url});return;}
     const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(5000),headers:{Authorization:`Bearer ${setting.mailKey}`,'Content-Type':'application/json'},body:JSON.stringify({...mail,from:setting.from})});
     if(!r.ok)throw Error('Email delivery request failed');
   };
   if(mailer)return send();
   const work=send().catch(()=>console.error('Account email provider rejected a request'));
   const schedule=requestTasks.getStore();
   if(schedule){schedule(work);return Promise.resolve();}
   return work;
 }
 const options = {
   appName:'IAG Cape Town Grocery Deals',
   database:pool,baseURL:setting.origin,secret:setting.secret,basePath:'/api/auth',
   trustedOrigins:[setting.origin],
   user:{modelName:'iag_auth_user'},
   account:{modelName:'iag_auth_account'},
   emailAndPassword:{enabled:true,requireEmailVerification:true,autoSignIn:false,minPasswordLength:12,maxPasswordLength:128,
     revokeSessionsOnPasswordReset:true,resetPasswordTokenExpiresIn:1800,
     sendResetPassword:({user,url}:{user:{email:string};url:string})=>email(user.email,url,true)},
   emailVerification:{sendOnSignUp:true,autoSignInAfterVerification:false,expiresIn:3600,
     sendVerificationEmail:({user,url}:{user:{email:string};url:string})=>email(user.email,url)},
   session:{modelName:'iag_auth_session',expiresIn:60*60*24*7,updateAge:60*60*24,cookieCache:{enabled:false}},
   verification:{modelName:'iag_auth_verification'},
   rateLimit:{enabled:true,storage:'database' as const,modelName:'iag_auth_rate_limit',window:60,max:90,customRules:{
     '/sign-up/email':{window:300,max:5},'/sign-in/email':{window:60,max:8},
     '/send-verification-email':{window:300,max:4},'/request-password-reset':{window:300,max:4},
   }},
   advanced:{useSecureCookies:setting.origin.startsWith('https:'),cookiePrefix:'iag-grocery',ipAddress:{ipAddressHeaders:['x-iag-client-ip']}},
 };
 return {pool,options,auth:betterAuth(options)};
}
