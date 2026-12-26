export const err=(message,status=400)=>Object.assign(new Error(message),{status});
const MS=86400000;
export const iso=d=>new Date(d).toISOString().slice(0,10);
export const addDays=(s,n)=>iso(Date.parse(s)+n*MS);
export const diff=(a,b)=>(Date.parse(b)-Date.parse(a))/MS;
export const text=(x,n=100)=>typeof x==='string'?x.trim().slice(0,n):'';
export const isDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&iso(Date.parse(x))===x;
export const airports={DEL:'Delhi',BOM:'Mumbai',BLR:'Bengaluru',GOI:'Goa',JAI:'Jaipur',KUU:'Kullu–Manali',SFO:'San Francisco',ORD:'Chicago',JFK:'New York',LAX:'Los Angeles',LHR:'London',CDG:'Paris',DXB:'Dubai',SIN:'Singapore',BKK:'Bangkok',NRT:'Tokyo',HND:'Tokyo'};
export function validate(raw={},today=iso(Date.now())){
 const from=text(raw.from,3).toUpperCase(),to=text(raw.to,3).toUpperCase(),start=raw.start,end=raw.end,guests=Number(raw.guests),budget=Number(raw.budget),currency=raw.currency||'INR',mode=raw.mode||'sample',includeHotel=raw.includeHotel!==false;
 if(typeof raw.from!=='string'||typeof raw.to!=='string'||raw.from.trim().length!==3||raw.to.trim().length!==3||!(/^[A-Z]{3}$/.test(from)&&/^[A-Z]{3}$/.test(to))||from===to)throw err('Enter two different three-letter IATA airport codes.');
 if(!isDate(start)||!isDate(end)||start<today||diff(start,end)<1||diff(start,end)>14)throw err('Choose future travel dates, 1–14 nights.');
 if(!Number.isInteger(guests)||guests<1||guests>8||!Number.isSafeInteger(budget)||budget<1||budget>100000000||!['INR','USD','EUR','GBP'].includes(currency)||!['sample','live'].includes(mode))throw err('Check travelers, budget, currency and search mode.');
 const city=text(raw.city,70)||airports[to]||'';
 if(!city)throw err('Enter the destination city for this airport.');
 const location=includeHotel?(text(raw.location,80)||city):'';
 const checkIn=includeHotel?(raw.checkIn||start):null,checkOut=includeHotel?(raw.checkOut||end):null;
 if(includeHotel&&(!isDate(checkIn)||!isDate(checkOut)||checkIn<start||checkOut>end||diff(checkIn,checkOut)<1))throw err('Hotel dates must be within your travel dates, with at least one night.');
 return {from,to,start,end,guests,budget,currency,mode,city,includeHotel,location,checkIn,checkOut,nights:includeHotel?diff(checkIn,checkOut):0,days:diff(start,end)+1};
}
