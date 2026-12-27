import {refreshAll} from '../../server/catalogue/refresh.ts';
export const config={schedule:'10 3,9,15,21 * * *'};
export default async function refresh(_req:Request,context:{deploy?:{context?:string}}){
 // Schedule is production-only. Do not allow preview runs to write production blobs.
 if(context.deploy?.context!=='production'&&process.env.CONTEXT!=='production')return new Response('Preview: no writes',{status:200});
 const result=await refreshAll();
 console.info('Catalogue refresh',JSON.stringify(result));
 return Response.json({result});
}
