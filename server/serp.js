import {err,text} from './validate.js';
import {guides,routingGuides} from './catalog.js';
const finite=(v)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const string=(v,max=120)=>text(v,max);
const gps=raw=>{const lat=raw?.latitude,lon=raw?.longitude;return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180&&(lat!==0||lon!==0)?[lat,lon]:null};
const localDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v)?v:null;
const safeLink=v=>{try{let u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
const safePhoto=v=>{const url=safeLink(v);if(!url)return null;const host=new URL(url).hostname;return /^(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|gstatic\.com)$/.test(host)?url:null};
export const liveEnabled=()=>process.env.ENABLE_LIVE==='true'&&Boolean(process.env.SERPAPI_API_KEY);
export function normalizeLeg(raw,from,to,date){
 const segments=Array.isArray(raw?.flights)?raw.flights:[];if(!segments.length)return null;
 const a=segments[0],b=segments.at(-1),departure=localDate(a.departure_airport?.time),arrival=localDate(b.arrival_airport?.time),price=finite(raw.price),duration=finite(raw.total_duration);
 if(!departure||!arrival||!departure.startsWith(date)||a.departure_airport?.id!==from||b.arrival_airport?.id!==to||price===null||duration===null)return null;
 return {from,to,departure,arrival,duration,price,stops:segments.length-1,carrier:segments.map(x=>string(x.airline)||'Carrier not listed').filter((v,i,a)=>a.indexOf(v)===i).join(' / ').slice(0,150),flightNumber:segments.map(x=>string(x.flight_number,20)).filter(Boolean).join(' / ').slice(0,100),travelClass:string(a.travel_class)||'Not specified',logo:safePhoto(raw.airline_logo)||safePhoto(a.airline_logo)};
}
export function normalizeFlights(out,inb,t){
 const get=(data,from,to,date)=>[...(data.best_flights||[]),...(data.other_flights||[])].map(x=>normalizeLeg(x,from,to,date)).filter(Boolean).slice(0,10);
 const outs=get(out,t.from,t.to,t.start),returns=get(inb,t.to,t.from,t.end);
 // Independent one-way options; pair for display, not a guaranteed round-trip fare.
 if(!outs.length||!returns.length)throw err('No usable outbound and return options were returned. Try different dates or airports.',422);
 const all=outs.flatMap(o=>returns.map(i=>({outbound:o,inbound:i,price:o.price+i.price,duration:o.duration+i.duration,stops:o.stops+i.stops,source:'serpapi'}))).filter(f=>f.outbound.arrival.slice(0,10)<f.inbound.departure.slice(0,10)||(f.outbound.arrival.slice(0,10)===f.inbound.departure.slice(0,10)&&f.outbound.arrival<f.inbound.departure)).sort((a,b)=>a.price-b.price||a.duration-b.duration);
 if(!all.length)throw err('No flight pair leaves time at the destination. Try longer travel dates.',422);
 const unique=[];for(const f of all){if(!unique.some(x=>x.outbound.departure===f.outbound.departure&&x.inbound.departure===f.inbound.departure&&x.outbound.flightNumber===f.outbound.flightNumber&&x.inbound.flightNumber===f.inbound.flightNumber))unique.push(f);}
 const chosen=[];for(const f of [unique[0],[...unique].sort((a,b)=>a.duration-b.duration)[0],[...unique].sort((a,b)=>a.stops-b.stops||a.price-b.price)[0],...unique]){if(f&&!chosen.includes(f))chosen.push(f);if(chosen.length===6)break}
 return chosen.map((f,i)=>({...f,id:'f'+(i+1)}));
}
export function normalizeHotels(data,t){
 const properties=Array.isArray(data.properties)?data.properties:data.name?[data]:[];
 return properties.filter(p=>!p.type||p.type==='hotel').map((p,i)=>{
  const nightly=finite(p.rate_per_night?.extracted_lowest)??finite(p.rate_per_night?.extracted_before_taxes_fees);
  const total=finite(p.total_rate?.extracted_lowest)??(nightly===null?null:Math.round(nightly*t.nights*100)/100);
  const name=string(p.name),rating=finite(p.overall_rating),amenities=(Array.isArray(p.amenities)?p.amenities:[]).map(a=>string(a,45)).filter(Boolean).slice(0,8);
  if(!name||nightly===null||total===null)return null;
  return {id:'h'+(i+1),name,point:gps(p.gps_coordinates),area:string(p.address)||string(p.neighborhood)||'Location not provided',nightly,total,rooms:null,rating:rating!==null&&rating<=5?rating:null,reviews:finite(p.reviews),amenities,description:string(p.description,600),link:safeLink(p.link),image:(Array.isArray(p.images)?p.images.map(x=>safePhoto(x.thumbnail)||safePhoto(x.original_image)).find(Boolean):null)||null,source:'serpapi'};
 }).filter(Boolean).slice(0,18);
}
export async function serpSearch(t,{fetcher=fetch,key=process.env.SERPAPI_API_KEY}={}){
 if(!key)throw err('SerpApi is not configured.',503);
 async function search(params){
  const q=new URLSearchParams({...params,api_key:key,hl:'en',currency:t.currency,gl:t.currency==='INR'?'in':'us'});
  let response;try{response=await fetcher('https://serpapi.com/search.json?'+q,{signal:AbortSignal.timeout(25000)})}catch{throw err('Travel search provider unavailable. Retry later or use sample mode.',502)}
  if(!response.ok)throw err(response.status===429?'Travel search quota reached.':'Travel search provider rejected the request.',response.status===429?429:502);
  let data;try{data=await response.json()}catch{throw err('Invalid travel search response.',502)}
  if(data.error)throw err('Travel provider returned no usable results or account access was rejected.',502);
  return data;
 }
 // One-way searches for both legs (single adult), plus hotel query for group size.
 const flight=(from,to,date)=>search({engine:'google_flights',type:'2',departure_id:from,arrival_id:to,outbound_date:date,adults:'1'});
 const [out,inb,hotel]=await Promise.all([flight(t.from,t.to,t.start),flight(t.to,t.from,t.end),t.includeHotel?search({engine:'google_hotels',q:'Hotels in '+t.location,check_in_date:t.checkIn,check_out_date:t.checkOut,adults:String(t.guests)}):null]);
 const flights=normalizeFlights(out,inb,t),hotels=hotel?normalizeHotels(hotel,t):[];
 if(t.includeHotel&&!hotels.length)throw err('No hotels with usable prices were returned. Adjust hotel location/dates or skip hotels.',422);
 return {source:'serpapi',flights,hotels,guide:guides[t.to]||routingGuides[t.to]||null,notice:'Search snapshots from SerpApi. Flight pairs are independent one-way quotes for one adult; group price is estimated. Hotel rates are for the searched party and dates; taxes, fees and room availability may vary.'};
}
