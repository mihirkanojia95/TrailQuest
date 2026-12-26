import {MongoClient} from 'mongodb';
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {err} from './validate.js';
export const persistent=()=>Boolean(process.env.MONGODB_URI);
export const random=()=>randomBytes(24).toString('hex');
export const hashed=t=>createHash('sha256').update(t).digest('hex');
const memory=new Map(),drafts=new Map(),quotas=new Map();
let dbPromise;
async function db(){
 if(!persistent())return null;
 if(!dbPromise)dbPromise=(async()=>{const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:5000,maxPoolSize:5});await client.connect();const db=client.db(process.env.MONGODB_DB||'trailquest_planner');await Promise.all([db.collection('searches').createIndex({expiresAt:1},{expireAfterSeconds:0}),db.collection('drafts').createIndex({owner:1,updatedAt:-1}),db.collection('quotas').createIndex({expiresAt:1},{expireAfterSeconds:0}),db.collection('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0})]);return db})().catch(e=>{dbPromise=null;throw e});
 return dbPromise;
}
export async function quota(key,cost,max,expiresAt){
 const d=await db();
 if(d){try{const r=await d.collection('quotas').updateOne({_id:key,count:{$lte:max-cost}},{$inc:{count:cost},$setOnInsert:{expiresAt}},{upsert:true});if(!r.modifiedCount&&!r.upsertedCount)throw err('Request allowance reached.',429)}catch(e){if(e.code===11000)throw err('Request allowance reached. Retry later or use sample mode.',429);throw e}}
 else{const now=Date.now();for(const [k,v] of quotas)if(v.expiresAt.getTime()<now)quotas.delete(k);const q=quotas.get(key)||{count:0,expiresAt};if(q.count+cost>max)throw err('Request allowance reached. Retry later.',429);q.count+=cost;quotas.set(key,q)}
}
export async function saveSearch(owner,t,c,selection){
 const row={_id:random(),owner,trip:t,catalog:c,selection,expiresAt:new Date(Date.now()+30*60000)};
 const d=await db();if(d)await d.collection('searches').insertOne(row);else{for(const [k,v] of memory)if(v.expiresAt<new Date()||memory.size>100)memory.delete(k);memory.set(row._id,row)}
 return row._id;
}
export async function getSearch(owner,id){
 if(typeof id!=='string'||!/^([a-f0-9]{48})$/.test(id))throw err('Invalid search ID.',404);
 const d=await db(),row=d?await d.collection('searches').findOne({_id:id,owner}):memory.get(id);
 if(!row||row.owner!==owner||row.expiresAt<new Date())throw err('Search expired. Search again to refresh travel options.',404);return row;
}
export async function saveDraft(owner,trip){
 const row={_id:random(),owner,trip,updatedAt:new Date()};const d=await db();
 if(d){if(await d.collection('drafts').countDocuments({owner})>=20)throw err('Delete a saved trip first.');await d.collection('drafts').insertOne(row)}
 else{if([...drafts.values()].filter(x=>x.owner===owner).length>=20||drafts.size>=500)throw err('Draft limit reached.');drafts.set(row._id,row)}return {id:row._id,trip,updatedAt:row.updatedAt};
}
export async function listDrafts(owner){const d=await db();const rows=d?await d.collection('drafts').find({owner}).sort({updatedAt:-1}).limit(20).toArray():[...drafts.values()].filter(x=>x.owner===owner).reverse();return rows.map(r=>({id:r._id,trip:r.trip,updatedAt:r.updatedAt}))}
export async function deleteDraft(owner,id){if(typeof id!=='string'||!/^([a-f0-9]{48})$/.test(id))throw err('Draft not found.',404);const d=await db();if(d){if(!(await d.collection('drafts').deleteOne({_id:id,owner})).deletedCount)throw err('Draft not found.',404)}else{if(drafts.get(id)?.owner!==owner)throw err('Draft not found.',404);drafts.delete(id)}}

const accounts=new Map(),sessions=new Map(),derive=promisify(scrypt);
const validEmail=e=>typeof e==='string'&&e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
const publicUser=a=>({id:a.id,name:a.name});
const accountKey=email=>hashed(email.trim().toLowerCase());
export async function register({email,password,name}={}){
 if(!validEmail(email)||typeof password!=='string'||password.length<12||password.length>128||typeof name!=='string'||!name.trim()||name.length>60)throw err('Enter a valid email, name and password of at least 12 characters.');
 const salt=random(),hash=Buffer.from(await derive(password,salt,64)).toString('hex'),row={_id:accountKey(email),id:random(),name:name.trim(),email:email.trim().toLowerCase(),salt,hash,createdAt:new Date()};
 const d=await db();if(d){try{await d.collection('accounts').insertOne(row)}catch(e){if(e.code===11000)throw err('Unable to create account. Try signing in or use a different email.',409);throw e}}
 else{if(accounts.has(row._id))throw err('Unable to create account. Try signing in or use a different email.',409);if(accounts.size>=200)throw err('Local demo account limit reached.',429);accounts.set(row._id,row)}return publicUser(row);
}
export async function login({email,password}={}){
 if(!validEmail(email)||typeof password!=='string'||password.length>128)throw err('Email or password is incorrect.',401);
 const d=await db(),id=accountKey(email),row=d?await d.collection('accounts').findOne({_id:id}):accounts.get(id);
 const attempt=Buffer.from(await derive(password,row?.salt||'constant-invalid-account-salt',64));const expected=row?Buffer.from(row.hash,'hex'):Buffer.alloc(64);
 if(!timingSafeEqual(attempt,expected)||!row)throw err('Email or password is incorrect.',401);return publicUser(row);
}
export async function createSession(user){const token=random(),row={_id:hashed(token),user,expiresAt:new Date(Date.now()+7*86400000)},d=await db();if(d)await d.collection('sessions').insertOne(row);else{for(const [k,v] of sessions)if(v.expiresAt<new Date())sessions.delete(k);if(sessions.size>=1000)throw err('Local session limit reached.',429);sessions.set(row._id,row)}return token}
export async function sessionUser(token){if(!/^[a-f0-9]{48}$/.test(token||''))return null;const id=hashed(token),d=await db(),row=d?await d.collection('sessions').findOne({_id:id}):sessions.get(id);return row&&row.expiresAt>new Date()?row.user:null}
export async function removeSession(token){if(!/^[a-f0-9]{48}$/.test(token||''))return;const id=hashed(token),d=await db();if(d)await d.collection('sessions').deleteOne({_id:id});else sessions.delete(id)}
export async function updateDraft(owner,id,trip){if(typeof id!=='string'||!/^([a-f0-9]{48})$/.test(id))throw err('Draft not found.',404);const updatedAt=new Date(),d=await db();if(d){if(!(await d.collection('drafts').updateOne({_id:id,owner},{$set:{trip,updatedAt}})).matchedCount)throw err('Draft not found.',404)}else{if(drafts.get(id)?.owner!==owner)throw err('Draft not found.',404);drafts.set(id,{...drafts.get(id),trip,updatedAt})}return {id,trip,updatedAt}}
