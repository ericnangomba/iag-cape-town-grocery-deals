import {readStates,mergeCatalogue,publicHealth} from '../../server/catalogue/state.ts';
import {localDay} from '../../src/lib/household.ts';
export default async function catalogue(req:Request,context:{deploy?:{context?:string}}){
 if(req.method!=='GET'&&req.method!=='HEAD')return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 const now=new Date().toISOString();
 const published=context.deploy?.context==='production'||process.env.CONTEXT==='production';
 const result=published?await readStates().catch(()=>({states:[],degraded:true})):{states:[],degraded:false};
 const offers=mergeCatalogue(result.states,localDay(new Date(now)));
 return Response.json({offers,servedAt:now,sources:publicHealth(result.states,now,offers),degraded:result.degraded},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
