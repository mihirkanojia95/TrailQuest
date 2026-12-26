import express from 'express';import helmet from 'helmet';
import {validate,err,airports} from './validate.js';import {sampleCatalog} from './catalog.js';
import {serpSearch,liveEnabled} from './serp.js';import {recommendAI,aiEnabled} from './gemini.js';import {assemble,choose} from './planner.js';import * as store from './store.js';
export function createApp({dev=false,hosted=Boolean(process.env.VERCEL),provider=serpSearch,model=recommendAI,liveReady=liveEnabled,aiReady=aiEnabled}={}){
 const app=express();app.disable('x-powered-by');app.use(helmet({contentSecurityPolicy:dev?false:{directives:{defaultSrc:["'self'"],imgSrc:["'self'","data:","https://*.googleusercontent.com","https://*.gstatic.com"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],connectSrc:["'self'"],frameSrc:["https://www.openstreetmap.org"]}}}));
 app.use('/api',express.json({limit:'40kb'}));
 app.use('/api',(req,res,next)=>{res.set('Cache-Control','no-store');if(!['GET','HEAD','OPTIONS'].includes(req.method)){const origin=req.get('origin');if(origin){try{if(new URL(origin).host!==req.get('host'))return next(err('Cross-origin request rejected.',403))}catch{return next(err('Invalid origin.',403))}}if(!req.is('application/json'))return next(err('Use a JSON request body.',415))}next()});
 const available=()=>!hosted||store.persistent();
 const token=req=>req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('tq2auth='))?.slice(8);
 const cookieOpts={httpOnly:true,sameSite:'strict',secure:hosted,path:'/'};
 const owner=async(req,res)=>{const account=available()?await store.sessionUser(token(req)):null;if(account)return 'account:'+account.id;let t=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('tq2='))?.slice(4);if(!/^[a-f0-9]{48}$/.test(t||'')){t=store.random();res.cookie('tq2',t,{httpOnly:true,sameSite:'strict',secure:hosted,path:'/',maxAge:30*86400000});}return store.hashed(t)};
 const throttle=new Map();
 function rate(req,res,next){const key=req.ip,now=Date.now();for(const [k,v] of throttle)if(v.exp<now)throttle.delete(k);const v=throttle.get(key)||{exp:now+60000,n:0};v.n++;throttle.set(key,v);if(v.n>20)return next(err('Too many requests. Try again in a minute.',429));next()}
 async function consumeAI(){const now=Date.now(),day=Math.floor(now/86400000),minute=Math.floor(now/60000);await store.quota('ai-day:'+day,1,20,new Date((day+2)*86400000));await store.quota('ai-minute:'+minute,1,3,new Date((minute+2)*60000))}
 app.get('/api/config',(_req,res)=>res.json({live:liveReady()&&available(),ai:aiReady()&&available(),database:store.persistent()?'mongodb':hosted?'browser':'memory',auth:available(),airports,source:'sample'}));
 app.post('/api/trips/search',rate,async(req,res)=>{
  const t=validate(req.body?.trip),who=await owner(req,res),useAI=req.body?.useAI===true;
  if(t.mode==='live'&&(!liveReady()||!available()))throw err('Configure SerpApi and persistent quota storage before live search.',503);
  if(useAI&&(!aiReady()||!available()))throw err('Configure Gemini before selecting AI recommendations.',503);
  const travelStart=performance.now();let c;
  if(t.mode==='live'){const now=new Date(),month=now.toISOString().slice(0,7);await store.quota('serp:'+month,t.includeHotel?3:2,240,new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+2,1)));c=await provider(t);}
  else c=sampleCatalog(t);
  const travelMs=Math.round(performance.now()-travelStart);const aiStart=performance.now();
  const base=choose(t,c);let selection=base,source='rules',aiNotice=null;
  if(useAI){try{await consumeAI();selection=await model(t,c);source='gemini';}
    catch(e){const reason={429:'Gemini quota reached. Check AI Studio rate limits.',403:'Gemini access was rejected. Check project permissions and the API key.',404:'Gemini model unavailable. Check the configured model in AI Studio.',400:'Gemini rejected the request or model settings.',504:'Gemini took too long to respond.',422:'Gemini returned an invalid recommendation.'}[e.status]||'Gemini could not respond.';aiNotice=reason+' Using rules-based planning instead.';}}
  const aiMs=useAI?Math.round(performance.now()-aiStart):null;
  let plan;try{plan=assemble(t,c,selection,source)}catch(e){if(source!=='gemini')throw e;selection=base;source='rules';aiNotice='Gemini selected infeasible options. Using rules-based planning instead.';plan=assemble(t,c,selection,source)}
  const searchId=available()?await store.saveSearch(who,t,c,selection):null;
  res.json({trip:t,catalog:c,plan,searchId,aiNotice,timing:{travelMs,aiMs}});
 });
 app.post('/api/trips/customize',rate,async(req,res)=>{
  const who=await owner(req,res),{searchId,flightId,hotelId}=req.body||{};let t,c,selection;
  if(searchId){const row=await store.getSearch(who,searchId);t=row.trip;c=row.catalog;selection=row.selection;}
  else{t=validate(req.body.trip);if(t.mode!=='sample')throw err('Refresh the live search first.',404);c=sampleCatalog(t);selection=choose(t,c)}
  const plan=assemble(t,c,{...selection,flightId,hotelId},'customized');res.json({plan});
 });
 app.get('/api/drafts',async(req,res)=>{if(!available())return res.json([]);res.json(await store.listDrafts(await owner(req,res)))});
 app.post('/api/drafts',async(req,res)=>{if(!available())throw err('Connect MongoDB to save drafts on a hosted site.',503);const t=validate(req.body.trip);res.json(await store.saveDraft(await owner(req,res),t))});
 app.delete('/api/drafts/:id',async(req,res)=>{if(!available())throw err('Draft not found.',404);await store.deleteDraft(await owner(req,res),req.params.id);res.json({ok:true})});
 app.put('/api/drafts/:id',rate,async(req,res)=>{if(!available())throw err('Draft not found.',404);res.json(await store.updateDraft(await owner(req,res),req.params.id,validate(req.body.trip)))});
 app.get('/api/auth/me',async(req,res)=>res.json({user:available()?await store.sessionUser(token(req)):null}));
 const authLimit=async(req,res,next)=>{if(!available())throw err('Connect MongoDB to enable accounts.',503);const window=Math.floor(Date.now()/600000);await store.quota('auth:'+store.hashed(req.ip)+':'+window,1,10,new Date((window+2)*600000));next()};
 for(const mode of ['register','login'])app.post('/api/auth/'+mode,rate,authLimit,async(req,res)=>{const user=await store[mode](req.body);await store.removeSession(token(req));const session=await store.createSession(user);res.cookie('tq2auth',session,{...cookieOpts,maxAge:7*86400000});res.json({user})});
 app.post('/api/auth/logout',async(req,res)=>{if(available())await store.removeSession(token(req));res.clearCookie('tq2auth',cookieOpts);res.json({ok:true})});
 app.use('/api',(_req,res)=>res.status(404).json({error:'Endpoint not found.'}));
 app.use((e,req,res,next)=>{if(res.headersSent)return next(e);const status=Number.isInteger(e.status)&&e.status>=400&&e.status<600?e.status:500;res.status(status).json({error:status===500?'Server configuration or processing error. Check the local server and retry.':e.message})});
 return app;
}
