import {test} from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import handler from '../api/index.js';import {iso,addDays} from '../server/validate.js';
test('Vercel handler supports config, stateless sample search and customize after rewrite',async()=>{
 const server=http.createServer(handler).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 try{
 const config=await fetch(base+'/api/index?__path=config').then(r=>r.json());assert.equal(config.database,'browser');assert.equal(config.live,false);assert.equal(config.ai,false);
 const today=iso(Date.now()),trip={from:'SFO',to:'ORD',start:addDays(today,10),end:addDays(today,14),city:'Chicago',guests:1,budget:2000,currency:'USD',includeHotel:true,mode:'sample'};
 const post=async(path,body)=>{const r=await fetch(base+'/api/index?__path='+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}};
 const r=await post('trips/search',{trip,useAI:false});assert.equal(r.status,200);assert.equal(r.data.searchId,null);assert.equal(r.data.plan.days.length,5);
 const re=await post('trips/customize',{trip,searchId:null,flightId:'f1',hotelId:'h2'});assert.equal(re.status,200);assert.equal(re.data.plan.hotel.id,'h2');
 }finally{await new Promise(r=>server.close(r))}
});
