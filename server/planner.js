import {addDays,err,text} from './validate.js';
const minutes=s=>Number(s.slice(11,13))*60+Number(s.slice(14,16));
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const rates={INR:{food:900,local:500,activities:600},USD:{food:45,local:18,activities:25},EUR:{food:42,local:17,activities:23},GBP:{food:36,local:15,activities:20}};
export function totalBudget(t,f,h){
 const r=rates[t.currency],flights=f.price*t.guests,hotels=h?.total||0,food=r.food*t.guests*t.days,transport=r.local*t.guests*t.days,activities=r.activities*t.guests*Math.max(0,t.days-2);
 const total=Math.round((flights+hotels+food+transport+activities)*100)/100;
 return {flights,hotels,food,transport,activities,total,remaining:Math.round((t.budget-total)*100)/100,budget:t.budget};
}
export function choose(t,c){
 const pairs=c.flights.flatMap(f=>(c.hotels.length?c.hotels:[null]).map(h=>({f,h,b:totalBudget(t,f,h)})));
 pairs.sort((a,b)=>{
  const fits=x=>x.b.remaining>=0; if(fits(a)!==fits(b))return Number(fits(b))-Number(fits(a));
  if(!fits(a))return a.b.total-b.b.total;
  // Prefer value, shorter travel and known rating within the budget; exact scores are deterministic.
  const score=x=>x.b.total/t.budget+.00015*x.f.duration+.035*x.f.stops-(x.h?.rating||0)*.035;
  return score(a)-score(b)
 });
 return {flightId:pairs[0].f.id,hotelId:pairs[0].h?.id||'',days:null};
}
function safeAISelection(data,t,c){
 if(!data||typeof data!=='object'||!c.flights.some(x=>x.id===data.flightId))throw err('AI returned an unknown flight option.',422);
 if(c.hotels.length?!c.hotels.some(x=>x.id===data.hotelId):data.hotelId!=='')throw err('AI returned an unknown hotel option.',422);
 if(!Array.isArray(data.days)||data.days.length!==t.days)throw err('AI itinerary did not cover all travel dates.',422);
 const used=new Set();
 for(const day of data.days){
  if(!Array.isArray(day)||day.length>3)throw err('AI itinerary had too many activities.',422);
  for(const a of day){if(typeof a!=='string'||a.length>100||!a.trim()||used.has(a.toLowerCase()))throw err('AI returned repeated or invalid activities.',422);
   if(c.guide&&!c.guide.activities.some(x=>x.id===a))throw err('AI selected an unknown activity.',422);used.add(a.toLowerCase())}
 }
 return data;
}
export {safeAISelection};
function activityOptions(t,c,selection){
 if(selection.days){return selection.days.map(d=>d.map(x=>c.guide?c.guide.activities.find(a=>a.id===x):({id:x,name:text(x,100),description:'AI-suggested attraction or activity. Confirm access, opening hours and local transport before visiting.',minutes:90})));}
 const a=[...(c.guide?.activities||[])];return Array.from({length:t.days},(_,i)=>a.splice(0,i===0||i===t.days-1?1:2));
}
function schedule(t,c,f,h,selection){
 const proposals=activityOptions(t,c,selection);const overflow=[];const days=[];
 const arrivalDate=f.outbound.arrival.slice(0,10),returnDate=f.inbound.departure.slice(0,10);
 const mealNames=c.guide?.food||['A locally available breakfast','Regional lunch','Local dinner'];
 const meal=(day,j)=>mealNames[(day*3+j)%mealNames.length];
 let lastArrive=minutes(f.outbound.arrival),lastDepart=minutes(f.inbound.departure);
 for(let i=0;i<t.days;i++){
  const date=addDays(t.start,i),rows=[];
  if(date===t.start)rows.push({time:f.outbound.departure.slice(11),end:null,title:'Outbound flight: '+f.outbound.from+' → '+f.outbound.to,detail:'Arrival '+f.outbound.arrival+' (destination local time). '+f.outbound.carrier+'.',kind:'flight'});
  if(date===arrivalDate)rows.push({time:f.outbound.arrival.slice(11),end:fmt(Math.min(1439,lastArrive+120)),title:'Arrive & transfer to your accommodation',detail:'Allow about 60 minutes for airport processing and 60 minutes for the transfer. Actual transit varies.',kind:'transfer'});
  if(date<arrivalDate||date>returnDate){overflow.push(...proposals[i]);days.push({date,rows});continue}
  let cursor=date===arrivalDate?Math.max(540,lastArrive+120):540;
  let limit=date===returnDate?Math.min(1140,lastDepart-180):1140;
  if(h&&date===t.checkIn&&date>=arrivalDate&&cursor+30<=limit){rows.push({time:fmt(cursor),end:fmt(cursor+30),title:'Hotel arrival / luggage drop',detail:h.name+' — confirm check-in time and whether early luggage storage is available.',kind:'stay'});cursor+=30;}
  if(cursor<660&&cursor+35<=limit){rows.push({time:fmt(cursor),end:fmt(cursor+35),title:'Breakfast',detail:'Start with a local café breakfast. Consider a regional breakfast if available.',kind:'meal'});cursor+=35;}
  const today=[...overflow.splice(0),...proposals[i]];
  let lunch=false,used=0;
  for(const a of today){
   if(!lunch&&cursor>=690&&cursor+45<=limit){rows.push({time:fmt(cursor),end:fmt(cursor+45),title:'Lunch break',detail:'Look for '+meal(i,1)+' or another nearby option.',kind:'meal'});cursor+=45;lunch=true}
   const transfer=30;
   if(used>=3||cursor+transfer+a.minutes+transfer>limit){overflow.push(a);continue}
   rows.push({time:fmt(cursor),end:fmt(cursor+transfer),title:'Transfer to '+a.name,detail:'Illustrative local transfer; verify actual route and traffic.',kind:'transfer'});
   cursor+=transfer;
   rows.push({time:fmt(cursor),end:fmt(cursor+a.minutes),title:a.name,detail:a.description,kind:'activity',activityId:a.id});
   cursor+=a.minutes;
   rows.push({time:fmt(cursor),end:fmt(cursor+transfer),title:'Return to your base / next transfer',detail:'Allow time to return before the next planned activity.',kind:'transfer'});cursor+=transfer;used++;
  }
  if(!lunch&&cursor>=660&&cursor+45<=limit){rows.push({time:fmt(cursor),end:fmt(cursor+45),title:'Lunch break',detail:'Look for '+meal(i,1)+'.',kind:'meal'});cursor+=45}
  if(date!==returnDate&&Math.max(cursor,1080)+45<=limit){rows.push({time:fmt(Math.max(cursor,1080)),end:fmt(Math.max(cursor,1080)+45),title:'Dinner & relaxation',detail:'Consider '+meal(i,2)+'.',kind:'meal'});cursor=Math.max(cursor,1080)+45}
  if(!rows.some(r=>r.kind==='activity')&&cursor<limit)rows.push({time:fmt(cursor),end:fmt(limit),title:'Flexible time',detail:'Rest, explore nearby public spaces, or verify an activity locally. No confirmed admission is assumed.',kind:'free'});
  if(date===returnDate){if(lastDepart>=180)rows.push({time:fmt(lastDepart-180),end:fmt(lastDepart-120),title:'Transfer to airport',detail:'Illustrative 60-minute transfer plus airport buffer. Confirm actual requirements.',kind:'transfer'});else rows.push({time:'Prior evening',end:null,title:'Arrange an earlier airport transfer',detail:'Departure is before 03:00. Confirm an airport transfer the previous evening and the airline check-in deadline.',kind:'transfer'});rows.push({time:f.inbound.departure.slice(11),end:null,title:'Return flight: '+f.inbound.from+' → '+f.inbound.to,detail:'Arrival '+f.inbound.arrival+' (origin local time). '+f.inbound.carrier+'.',kind:'flight'})}
  days.push({date,rows});
 }
 return {days,unscheduled:overflow.map(a=>a.name)};
}
export function assemble(t,c,selection,source='rules'){
 const f=c.flights.find(x=>x.id===selection.flightId),h=c.hotels.find(x=>x.id===selection.hotelId)||null;
 if(!f||(c.hotels.length&&!h))throw err('Select known flight and hotel options.');
 if(f.outbound.arrival.slice(0,10)>f.inbound.departure.slice(0,10)||f.outbound.arrival.slice(0,10)===f.inbound.departure.slice(0,10)&&minutes(f.outbound.arrival)+180>=minutes(f.inbound.departure))throw err('The selected flights leave no feasible time at the destination.',422);
 const b=totalBudget(t,f,h),minFlight=Math.min(...c.flights.map(x=>x.price)),minDuration=Math.min(...c.flights.map(x=>x.duration));
 const reasonsFlight=[{label:'Price',value:f.price===minFlight?'Lowest combined one-adult estimate in the returned options.':'Compared with the lowest option, this pair costs '+(f.price-minFlight).toFixed(2)+' '+t.currency+' more per traveler.'},{label:'Duration',value:f.duration===minDuration?'Shortest combined flight duration in the returned options.':f.duration+' minutes total scheduled duration, '+(f.duration-minDuration)+' minutes longer than the quickest option.'},{label:'Stops',value:f.stops===0?'Nonstop on both legs.':f.stops+' total stops across the two legs.'},{label:'Class',value:f.outbound.travelClass+' outbound / '+f.inbound.travelClass+' return.'}];
 const reasonsHotel=h?[{label:'Price',value:h.nightly===Math.min(...c.hotels.map(x=>x.nightly))?'Lowest nightly rate among the returned hotels.':'Compare the listed nightly rate and complete stay total; this selection offers a different price/amenity trade-off.'},{label:'Rating',value:h.rating===null?'No rating supplied.':h.rating+'/5'+(h.reviews!==null?' from '+h.reviews+' reviews.':c.source==='sample'?' (fictional sample rating).':'.')},{label:'Location',value:h.area||'Exact address not supplied; verify before booking.'},{label:'Amenities',value:h.amenities.length?h.amenities.join(', ')+'. Check room-specific conditions.':'No amenities supplied.'}]:[];
 const itinerary=schedule(t,c,f,h,selection);
 const warnings=['Flights, lodging, meals and activities are not booked. All activity and local transfer times are planning estimates.'];
 if(c.source==='serpapi')warnings.push('Flight pair is two independently searched one-way quotes; not a confirmed round-trip ticket. Hotel availability and final costs may change.');
 if(!h)warnings.push('No hotel selected: your lodging cost is excluded from the budget.');
 if(h&&t.location.toLowerCase()!==t.city.toLowerCase())warnings.push('The hotel search area differs from the destination city. Verify actual travel distances between the hotel and proposed activities.');
 if(!c.guide&&source!=='gemini')warnings.push('No curated destination activities are available for this airport in rules-based mode. The schedule leaves flexible time; enable Gemini for unverified sightseeing suggestions.');
 if(h&&(t.checkIn!==t.start||t.checkOut!==t.end))warnings.push('Hotel dates cover only part of your trip. Remaining nights are not included.');
 if(h&&f.outbound.arrival.slice(0,10)>t.checkIn)warnings.push('The outbound flight arrives after your selected check-in date. Review whether you need to change the hotel dates.');
 if(source==='gemini'&&!c.guide)warnings.push('Attractions suggested by Gemini are unverified; use destination tourism websites to check access and opening hours.');
 if(b.remaining<0)warnings.push('Estimated total exceeds your budget.');
 if(itinerary.unscheduled.length)warnings.push(itinerary.unscheduled.length+' suggested activities did not fit the available time and were omitted.');
 return {source,flight:f,hotel:h,budget:b,reasonsFlight,reasonsHotel,days:itinerary.days,warnings,selected:{flightId:f.id,hotelId:h?.id||''},unscheduled:itinerary.unscheduled};
}
