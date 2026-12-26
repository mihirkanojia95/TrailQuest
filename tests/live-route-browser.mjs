import express from 'express';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {createApp} from '../server/app.js';
import {serpSearch} from '../server/serp.js';
import {choose} from '../server/planner.js';
import {err} from '../server/validate.js';
let mode='failure',calls=0,aiCalls=0;
const mock=async url=>{
 const q=new URL(url).searchParams;calls++;
 const data=q.get('engine')==='google_hotels'?{properties:[{type:'hotel',name:'Test stay',rate_per_night:{extracted_lowest:100},gps_coordinates:{latitude:28.63,longitude:77.22}}]}:{best_flights:[{price:100,total_duration:150,flights:[{departure_airport:{id:q.get('departure_id'),time:q.get('outbound_date')+' 06:00'},arrival_airport:{id:q.get('arrival_id'),time:q.get('outbound_date')+' 08:30'},airline:'Test Airline',flight_number:'XX101',travel_class:'Economy'}]}]};
 return {ok:true,json:async()=>data};
};
const app=createApp({dev:true,liveReady:()=>true,aiReady:()=>true,provider:t=>serpSearch(t,{fetcher:mock,key:'mock'}),model:async(t,c)=>{
 aiCalls++;if(mode==='failure')throw err('Mock quota',429);
 return {...choose(t,c),days:Array.from({length:t.days},(_,i)=>i===1?[c.guide?.activities[0].id||'Central Park']:[])};
}});
app.use(express.static(resolve('dist')));
const srv=app.listen(0,'127.0.0.1');await new Promise(r=>srv.once('listening',r));
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:1440,height:1000}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+srv.address().port);await p.getByRole('button',{name:'Try Chicago example'}).click();
 async function airport(label,code){const field=p.getByLabel(label);await field.fill(code);await p.getByRole('option',{name:new RegExp(code+'$')}).click()}
 await airport('From (airport code)','BLR');await airport('To (airport code)','DEL');
 await p.getByLabel('Travel data').selectOption('live');await p.getByRole('checkbox',{name:'Use Gemini AI'}).check();
 await p.getByRole('button',{name:'Search trips & generate itinerary'}).click();
 await p.locator('#results').waitFor();assert.equal(calls,3);assert.equal(aiCalls,1);
 assert.ok(await p.getByText('Gemini quota reached.',{exact:false}).isVisible());
 assert.ok(await p.getByText('Travel search:',{exact:false}).isVisible());
 await p.getByLabel('Route day').selectOption('1');assert.ok(await p.locator('.map-stop').count()>1);
 assert.ok(await p.locator('.map-plot svg g').count()>1);
 const route=p.getByRole('link',{name:'Open daily route in Google Maps'});
 assert.ok((await route.getAttribute('href')).includes('waypoints='));
 await p.locator('#route-map').scrollIntoViewIfNeeded();await p.screenshot({path:'/tmp/tq-delhi-route.png'});
 await p.route('https://www.openstreetmap.org/export/embed.html?*',r=>r.fulfill({contentType:'text/html',body:'<p>Mock map embed</p>'}));
 await p.getByRole('button',{name:'Show street map'}).click();assert.ok(await p.locator('iframe[title="OpenStreetMap landmark map"]').count());await p.getByRole('button',{name:'Show overview'}).click();
 mode='success';await airport('To (airport code)','JFK');
 await p.getByLabel('Include hotels').uncheck();await p.getByRole('button',{name:'Search trips & generate itinerary'}).click();
 await p.getByText('GEMINI RECOMMENDATION',{exact:true}).waitFor();
 await p.getByLabel('Route day').selectOption('1');assert.ok(await p.getByText('Central Park',{exact:false}).last().isVisible());
 assert.ok(await p.locator('.map-fallback').isVisible());assert.ok((await p.locator('.daily-map-link').getAttribute('href')).includes('Central+Park'));
 assert.equal(calls,5);assert.equal(aiCalls,2);assert.deepEqual(errors,[]);
 console.log('PASS: live Delhi with Gemini fallback, mapped hotel and landmarks, street view toggle, unknown AI landmark map link, no additional provider requests');
}finally{await b.close();await new Promise(r=>srv.close(r))}
