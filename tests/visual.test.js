import {test} from 'node:test';import assert from 'node:assert/strict';import {createApp} from '../server/app.js';
test('account password login, isolated drafts, edit, logout and invalid password',async()=>{
 const s=createApp().listen(0,'127.0.0.1');await new Promise(r=>s.once('listening',r));const base='http://127.0.0.1:'+s.address().port;
 const request=async(path,method='GET',body,cookie='')=>{const r=await fetch(base+'/api/'+path,{method,headers:{'Content-Type':'application/json',Cookie:cookie},...(method!=='GET'?{body:JSON.stringify(body||{})}:{})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0],header:r.headers.get('set-cookie')}};
 try{
 let r=await request('auth/register','POST',{name:'Test traveler',email:'visual-test@example.invalid',password:'testing-password-123'});
 assert.equal(r.status,200);assert.equal(r.body.user.name,'Test traveler');assert.ok(r.header.includes('HttpOnly'));assert.ok(!JSON.stringify(r.body).includes('password'));const cookie=r.cookie;
 const start=new Date(Date.now()+5*86400000).toISOString().slice(0,10),end=new Date(Date.now()+8*86400000).toISOString().slice(0,10);
 const trip={from:'SFO',to:'ORD',start,end,guests:2,budget:3000,currency:'USD',mode:'sample'};
 r=await request('drafts','POST',{trip},cookie);assert.equal(r.status,200);let id=r.body.id;
 assert.equal((await request('drafts')).body.length,0);
 r=await request('drafts/'+id,'PUT',{trip:{...trip,guests:3}},cookie);assert.equal(r.body.trip.guests,3);
 assert.equal((await request('drafts/'+id,'DELETE',{})).status,404);
 await request('auth/logout','POST',{},cookie);assert.equal((await request('auth/me','GET',null,cookie)).body.user,null);
 assert.equal((await request('auth/login','POST',{email:'visual-test@example.invalid',password:'incorrect-password'})).status,401);
 r=await request('auth/login','POST',{email:'visual-test@example.invalid',password:'testing-password-123'});assert.equal(r.status,200);assert.equal((await request('drafts','GET',null,r.cookie)).body[0].trip.guests,3);
 }finally{await new Promise(r=>s.close(r))}
});
