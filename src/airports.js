// Client-side search over the bundled public-domain airport directory.
// The directory is fetched once on first focus; no external autocomplete API is called.
const aliases={US:'USA United States of America',GB:'UK Britain England Scotland Wales',VN:'Viet Nam',KR:'South Korea Republic of Korea',CZ:'Czech Republic',AE:'UAE',RU:'Russia',TW:'Taiwan',IN:'Bharat Hindustan',NL:'Holland',MM:'Burma',TR:'Turkey Türkiye'};
// Prefer recognizable hubs for broad country queries; not a traffic ranking.
const hubs=new Set('HAN SGN DAD DEL BOM BLR JFK LAX SFO ORD LHR LGW CDG ORY DXB AUH SIN BKK HND NRT ICN AMS FRA MUC SYD MEL YYZ YVR AKL IST DOH KUL HKG TPE PEK PVG MAD BCN FCO JNB CPT'.split(' '));
const normalize=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function buildAirportIndex(data){
 return data.airports.map(([code,city,name,countryCode,scheduled,size,municipality,keywords])=>{
  const [country,countryKeywords]=data.countries[countryCode]||[countryCode,''];
  const cityKey=normalize(city),countryKey=normalize(country),nameKey=normalize(name);
  const countryAlias=normalize([countryKeywords,aliases[countryCode]].filter(Boolean).join(' '));
  return {code,city,name,country,scheduled,size,cityKey,countryKey,nameKey,countryAlias,search:normalize([code,city,name,municipality,keywords,country,countryKeywords,aliases[countryCode]].filter(Boolean).join(' '))};
 });
}
export function searchAirports(index,query,limit=20){
 const q=normalize(query);if(!q)return [];
 const tokens=q.split(' ');
 const result=[];
 for(const a of index){
  if(!tokens.every(t=>a.search.includes(t)))continue;
  const code=a.code.toLowerCase();
  const countryMatch=a.countryKey===q||a.countryAlias.split(' ').includes(q);
  const rank=code===q?0:a.cityKey===q?1:countryMatch?2:a.cityKey.startsWith(q)?3:a.nameKey.startsWith(q)?4:code.startsWith(q)?5:a.countryKey.startsWith(q)?6:7;
  result.push({a,rank});
 }
 return result.sort((x,y)=>x.rank-y.rank||Number(y.a.scheduled)-Number(x.a.scheduled)||(x.rank===2&&y.rank===2?Number(hubs.has(y.a.code))-Number(hubs.has(x.a.code)):0)||y.a.size-x.a.size||x.a.city.localeCompare(y.a.city)||x.a.code.localeCompare(y.a.code)).slice(0,limit).map(x=>x.a);
}
let directoryPromise;
export function loadAirports(){
 if(!directoryPromise)directoryPromise=fetch('/airport-directory.json').then(r=>{if(!r.ok)throw Error('Airport directory unavailable');return r.json()}).then(buildAirportIndex).catch(e=>{directoryPromise=null;throw e});
 return directoryPromise;
}
