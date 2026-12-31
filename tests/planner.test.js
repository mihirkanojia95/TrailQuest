import {test} from 'node:test';import assert from 'node:assert/strict';
import {validate,iso,addDays} from '../server/validate.js';
import {sampleCatalog} from '../server/catalog.js';
import {choose,assemble,safeAISelection,totalBudget} from '../server/planner.js';
import {normalizeFlights,normalizeHotels,serpSearch} from '../server/serp.js';
import {recommendAI} from '../server/gemini.js';
import {createApp} from '../server/app.js';
const today=iso(Date.now()),raw={from:'SFO',to:'ORD',city:'Chicago',start:addDays(today,10),end:addDays(today,16),guests:2,budget:2400,currency:'USD',includeHotel:true,mode:'sample'},t=validate(raw),c=sampleCatalog(t);
test('validates input, IATA, distinct route, dates, optional hotel, check in/out',()=>{
 assert.equal(t.days,7);assert.equal(t.nights,6);assert.equal(t.checkIn,t.start);assert.equal(validate({...raw,includeHotel:false}).nights,0);
 for(const bad of [{from:'ABCD'},{to:'SFO'},{end:raw.start},{guests:0},{currency:'BTC'},{checkIn:addDays(t.start,-1)},{checkOut:addDays(t.end,1)}])assert.throws(()=>validate({...raw,...bad}));
 assert.throws(()=>sampleCatalog(validate({...raw,to:'LHR',city:'London'})));
});
test('sample choices use known IDs, calculate group and hotel dates, itinerary stays consistent',()=>{
 const p=assemble(t,c,choose(t,c));assert.equal(p.days.length,7);assert.equal(p.source,'rules');assert.ok(p.days[0].rows.some(r=>r.kind==='flight'));assert.ok(p.days.at(-1).rows.some(r=>r.kind==='flight'));
 assert.equal(p.budget.flights,p.flight.price*t.guests);assert.equal(p.budget.hotels,p.hotel.total);assert.equal(p.budget.total, Object.values(p.budget).slice(0,5).reduce((n,x)=>n+x,0));assert.equal(p.budget.remaining,t.budget-p.budget.total);
 assert.ok(p.reasonsFlight.length===4&&p.reasonsHotel.length===4);
 assert.throws(()=>assemble(t,c,{flightId:'fake',hotelId:'h1'}));
});
test('hotel optional, partial dates and over-budget clearly indicated',()=>{
 let x=validate({...raw,includeHotel:false,budget:50});let p=assemble(x,sampleCatalog(x),choose(x,sampleCatalog(x)));assert.equal(p.hotel,null);assert.equal(p.budget.hotels,0);assert.ok(p.budget.remaining<0);assert.ok(p.warnings.some(w=>w.includes('excluded')));
 x=validate({...raw,checkIn:addDays(t.start,1),checkOut:addDays(t.end,-1)});p=assemble(x,sampleCatalog(x),choose(x,sampleCatalog(x)));assert.ok(p.warnings.some(w=>w.includes('part of your trip')));
});
const realLeg=(from,to,d,price)=>({price,total_duration:260,flights:[{departure_airport:{id:from,time:d+' 06:00'},arrival_airport:{id:to,time:d+' 12:00'},airline:'Test Carrier',flight_number:'XX123',travel_class:'Economy'}]});
test('SerpApi adapter normalizes both legs, class, prices, hotels without inventing missing fields',()=>{
 const f=normalizeFlights({best_flights:[realLeg('SFO','ORD',t.start,150)]},{other_flights:[realLeg('ORD','SFO',t.end,200)]},t);assert.equal(f[0].price,350);assert.equal(f[0].outbound.carrier,'Test Carrier');assert.equal(f[0].inbound.from,'ORD');
 const h=normalizeHotels({properties:[{type:'hotel',name:'Test property',rate_per_night:{extracted_lowest:100},total_rate:{extracted_lowest:600},overall_rating:4.1,amenities:['Wi-Fi'],link:'javascript:evil()'}]},t);
 assert.equal(h[0].total,600);assert.equal(h[0].rating,4.1);assert.equal(h[0].link,null);assert.equal(h[0].area,'Location not provided');assert.equal(h[0].rooms,null);
 assert.throws(()=>normalizeFlights({}, {},t));
});
test('provider sends exactly 3 queries, single adult airfare, group hotel, no key in output',async()=>{
 let seen=[];const secret='private-placeholder';const provider=async url=>{const q=new URL(url).searchParams;seen.push(Object.fromEntries(q));const data=q.get('engine')==='google_hotels'?{properties:[{type:'hotel',name:'Demo Hotel',rate_per_night:{extracted_lowest:100}}]}:{best_flights:[realLeg(q.get('departure_id'),q.get('arrival_id'),q.get('outbound_date'),100)]};return {ok:true,json:async()=>data}};
 const r=await serpSearch(t,{key:secret,fetcher:provider});assert.equal(seen.length,3);assert.equal(seen[0].adults,'1');assert.equal(seen[2].adults,'2');assert.equal(seen[2].check_in_date,t.checkIn);assert.equal(r.flights[0].price,200);assert.ok(!JSON.stringify(r).includes(secret));
});
test('Gemini structured output selects only known IDs, no duplicate or invented activities',async()=>{
 const selection={flightId:'f1',hotelId:'h2',days:Array.from({length:t.days},(_,i)=>i===1?['river']:[])};
 const key='private-test-key';
 const mock=async(url,req)=>{
   assert.ok(url.endsWith('/gemini-3.5-flash-lite:generateContent'));
   assert.ok(!url.includes(key));
   assert.equal(req.headers['x-goog-api-key'],key);
   assert.equal(req.method,'POST');
   assert.ok(req.signal instanceof AbortSignal);
   const body=JSON.parse(req.body),schema=body.generationConfig.responseJsonSchema;
   assert.equal(body.generationConfig.responseMimeType,'application/json');
   assert.deepEqual(schema.properties.flightId.enum,c.flights.map(f=>f.id));
   assert.deepEqual(schema.properties.hotelId.enum,c.hotels.map(h=>h.id));
   assert.equal(schema.properties.days.minItems,t.days);
   assert.equal(schema.properties.days.maxItems,t.days);
   assert.ok(schema.properties.days.items.items.enum.includes('river'));
   const input=JSON.parse(body.contents[0].parts[0].text);
   assert.equal(input.budget,2400);assert.equal(input.dates.length,t.days);
   const json=JSON.stringify(selection);
   return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'ignore thought'},{text:json.slice(0,20)},{text:json.slice(20)}]}}]})};
 };
 assert.deepEqual(await recommendAI(t,c,{key,fetcher:mock,model:'gemini-3.5-flash-lite'}),selection);
 assert.throws(()=>safeAISelection({...selection,hotelId:'fake'},t,c));assert.throws(()=>safeAISelection({...selection,days:selection.days.map((d,i)=>i===1?['fake']:d)},t,c));
});
test('HTTP full workflow with owner-isolated search and drafts, unknown option rejected, AI mock selected',async()=>{
 const model=async(t,c)=>({...choose(t,c),days:Array.from({length:t.days},()=>[])});
 const srv=createApp({dev:true,model,aiReady:()=>true}).listen(0,'127.0.0.1');await new Promise(r=>srv.once('listening',r));const base='http://127.0.0.1:'+srv.address().port+'/api/';
 const call=async(path,method='GET',body,cookie)=>{const r=await fetch(base+path,{method,headers:{...(cookie?{cookie}:{}),...(method!=='GET'?{'Content-Type':'application/json'}:{})},...(method!=='GET'?{body:JSON.stringify(body||{})}:{})});return{status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}};
 try{const x=await call('trips/search','POST',{trip:raw,useAI:true});assert.equal(x.status,200);assert.equal(x.data.plan.source,'gemini');assert.ok(x.cookie);const a=await call('trips/customize','POST',{searchId:x.data.searchId,trip:raw,flightId:'f2',hotelId:'h3'},x.cookie);assert.equal(a.status,200);assert.equal(a.data.plan.flight.id,'f2');
 assert.equal((await call('trips/customize','POST',{searchId:x.data.searchId,trip:raw,flightId:'f2',hotelId:'h3'})).status,404);
 assert.equal((await call('trips/customize','POST',{searchId:x.data.searchId,flightId:'forged',hotelId:'h3'},x.cookie)).status,400);
 const d=await call('drafts','POST',{trip:raw},x.cookie);assert.equal(d.status,200);assert.equal((await call('drafts','GET',null,x.cookie)).data.length,1);assert.equal((await call('drafts','GET')).data.length,0);assert.equal((await call('drafts/'+d.data.id,'DELETE',{},x.cookie)).status,200);
 }finally{await new Promise(r=>srv.close(r))}
});

test('Gemini adapter rejects malformed, truncated, repeated, and unknown recommendations',async()=>{
 const selection={flightId:'f1',hotelId:'h2',days:Array.from({length:t.days},()=>[])};
 const response=(value,finishReason='STOP')=>async()=>({ok:true,json:async()=>({candidates:[{finishReason,content:{parts:[{text:typeof value==='string'?value:JSON.stringify(value)}]}}]})});
 const run=fetcher=>recommendAI(t,c,{key:'private-test-key',fetcher});
 for(const bad of [
   '{broken',
   {...selection,flightId:'invented'},
   {...selection,hotelId:'invented'},
   {...selection,days:selection.days.slice(1)},
   {...selection,days:selection.days.map((d,i)=>i<2?['river']:d)},
   {...selection,days:selection.days.map((d,i)=>i===0?['invented']:d)},
 ]) await assert.rejects(run(response(bad)),e=>e.status===422);
 await assert.rejects(run(response(selection,'MAX_TOKENS')),e=>e.status===422);
 await assert.rejects(run(async()=>({ok:false,status:429})),e=>e.status===429);
 await assert.rejects(run(async()=>({ok:false,status:503})),e=>e.status===502);
});

test('Gemini schema requires an empty hotel ID when hotels are omitted',async()=>{
 const noHotel=validate({...raw,includeHotel:false});
 const catalog=sampleCatalog(noHotel);
 const selection={flightId:catalog.flights[0].id,hotelId:'',days:Array.from({length:noHotel.days},()=>[])};
 const mock=async(_url,req)=>{
   assert.deepEqual(JSON.parse(req.body).generationConfig.responseJsonSchema.properties.hotelId.enum,['']);
   return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(selection)}]}}]})};
 };
 assert.deepEqual(await recommendAI(noHotel,catalog,{key:'private-test-key',fetcher:mock}),selection);
});
