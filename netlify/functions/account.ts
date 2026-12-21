import { accountFetch } from '../../server/handler.ts';
import { requestTasks } from '../../server/auth.ts';

type Context = {waitUntil: (work:Promise<void>)=>void; ip?:string};

export const config = {path:['/api/auth/*','/api/household']};
export default function account(request:Request,context:Context) {
 const headers=new Headers(request.headers);
 headers.delete('x-iag-client-ip');
 if(context.ip)headers.set('x-iag-client-ip',context.ip);
 const trustedRequest=new Request(request,{headers});
 return requestTasks.run(work=>context.waitUntil(work),()=>accountFetch(trustedRequest));
}
