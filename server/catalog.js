import {err,addDays} from './validate.js';
const make=(id,name,description,minutes)=>({id,name,description,minutes});
export const guides={
 ORD:{city:'Chicago',activities:[make('millennium','Millennium Park','See public art and the famous Cloud Gate sculpture.',75),make('river','Chicago Riverwalk','Explore the riverfront and architectural views.',70),make('art','Art Institute of Chicago','Explore selected galleries of art and design.',150),make('loop','The Loop','Walk through central Chicago and its landmark streets.',75),make('museum','Museum Campus','Explore the lakefront museum district; choose a museum if open.',120),make('navy','Navy Pier','Enjoy the lakefront and skyline views.',90),make('mile','Magnificent Mile','Explore shops and historic architecture.',90),make('lincoln','Lincoln Park','Discover the neighborhood and green spaces.',90),make('west','West Loop','Explore the neighborhood and food spots.',75),make('lake','Lakefront Trail','A waterfront stroll where conditions permit.',60)],food:['Chicago-style deep-dish pizza','Chicago-style hot dog','Italian beef sandwich','Garrett-style caramel and cheese popcorn','Local bakery or café breakfast','A casual neighborhood dinner']},
 GOI:{city:'Goa',activities:[make('font','Fontainhas','Explore the colorful lanes of Panjim.',90),make('beach','Calangute Beach','Relax and take a scenic shore walk.',90),make('fort','Fort Aguada','Enjoy the historic fort and coastal views.',100),make('old','Old Goa','Explore the church heritage precinct.',100),make('miramar','Miramar Beach','Relax near the waterfront of Panjim.',60),make('anjuna','Anjuna Beach','Visit the coastal viewpoints.',90),make('spice','Spice plantation','Discover regional spices at an authorized tour.',120)],food:['Goan fish curry rice','Goan vegetarian thali','Chicken cafreal','Bebinca','Patoleo','Chicken xacuti']},
 JAI:{city:'Jaipur',activities:[make('hawa','Hawa Mahal','Admire the Palace of Winds and old-city streets.',60),make('amber','Amber Fort','Visit the hilltop heritage complex.',150),make('palace','City Palace','Explore the public museum and palace areas.',120),make('market','Johari Bazaar','Browse traditional market lanes.',75),make('jantar','Jantar Mantar','Discover the historic astronomical observatory.',75),make('jal','Jal Mahal','See the Water Palace from the lakeside.',50),make('albert','Albert Hall Museum','Discover collections of regional art and history.',100)],food:['Dal baati churma','Pyaaz kachori','Ghevar','Gatte ki sabzi','Ker sangri','Malpua']},
 KUU:{city:'Manali',activities:[make('old','Old Manali','Explore hillside lanes and cafés.',75),make('solang','Solang Valley','Enjoy alpine mountain scenery.',120),make('temple','Hadimba Temple','Explore the temple and cedar woodland.',75),make('naggar','Naggar','Discover the heritage village and valley views.',100),make('vashisht','Vashisht Village','See traditional architecture and temple surroundings.',70),make('beas','Beas Riverside','Walk at a designated riverside viewpoint.',60),make('market','Mall Road','Browse local shops and cafés.',70)],food:['Siddu','Kullu dham','Momos','Mittha','Baturu','Chana madra']}
};
// Route-only catalogs provide offline sightseeing coordinates without spending API credits.
// Locations and visit ideas: Delhi Tourism, UNESCO and Karnataka Tourism (see docs).
export const routingGuides={
 DEL:{city:'Delhi',routeOnly:true,activities:[
  {...make('india-gate','India Gate','Walk around the memorial and public precinct.',60),point:[28.6129,77.2295]},
  {...make('humayun',"Humayun’s Tomb",'Explore the garden-tomb complex.',100),point:[28.5933,77.2507]},
  {...make('lodhi','Lodhi Garden','Enjoy the gardens and historic monuments.',75),point:[28.5930,77.2195]},
  {...make('red-fort','Red Fort','Visit the historic fort precinct; check admission.',120),point:[28.6558,77.2403]},
  {...make('chandni','Chandni Chowk','Explore the market lanes and street food.',75),point:[28.6561,77.2304]},
  {...make('qutb','Qutb Minar','Explore the Mehrauli heritage complex.',100),point:[28.5244,77.1854]},
  {...make('lotus','Lotus Temple','Visit the Bahá’í house of worship if open.',60),point:[28.5535,77.2588]},
  {...make('purana','Purana Qila','Explore the historic fort precinct.',90),point:[28.6096,77.2437]}
 ],food:['Chole bhature','Paratha','Butter chicken','Chaat','Kebabs','Jalebi']},
 BLR:{city:'Bengaluru',routeOnly:true,activities:[
  {...make('cubbon','Cubbon Park','Explore central green spaces and walking paths.',75),point:[12.9763,77.5929]},
  {...make('vidhana','Vidhana Soudha','Admire the architecture from public areas.',45),point:[12.9796,77.5906]},
  {...make('lalbagh','Lalbagh Botanical Garden','Walk through the botanical gardens.',120),point:[12.9507,77.5847]},
  {...make('palace','Bengaluru Palace','Explore the palace if public access is available.',120),point:[12.9987,77.5920]},
  {...make('museum','Visvesvaraya Industrial and Technological Museum','Explore science and engineering exhibits.',100),point:[12.9752,77.5963]},
  {...make('sankey','Sankey Tank','Explore the public lakeside promenade.',60),point:[13.0077,77.5746]}
 ],food:['Masala dosa','Idli and vada','Bisi bele bath','Mysore pak','Filter coffee','Ragi mudde']}
};
const baseHotels=[
 ['Harborline Guesthouse','Budget district',85,3.8,2,['Wi-Fi','24-hour front desk']],
 ['Juniper City Stay','Central district',105,4.3,2,['Wi-Fi','Breakfast option']],
 ['Maple Court Hotel','Museum area',125,4.5,2,['Wi-Fi','Gym']],
 ['Parkview Residence','Park district',145,4.6,3,['Breakfast option','Family rooms']],
 ['Cedar House Inn','Residential area',92,4.0,2,['Wi-Fi']],
 ['Lakeside Suites','Waterfront area',168,4.7,3,['Wi-Fi','Kitchenette']],
 ['The Lantern Hotel','Shopping district',118,4.2,2,['Wi-Fi','Restaurant']],
 ['Northbridge Boutique','Central district',155,4.8,2,['Wi-Fi','Breakfast option']]
];
const amounts={USD:1,INR:84,EUR:.92,GBP:.78};
export function sampleCatalog(t){
 const us=t.from==='SFO'&&t.to==='ORD',india=['DEL','BOM','BLR'].includes(t.from)&&['GOI','JAI','KUU'].includes(t.to);
 if(!us&&!india)throw err('Sample routes: SFO → ORD or DEL/BOM/BLR → GOI/JAI/KUU. Enable SerpApi for other airports.',422);
 const scale=amounts[t.currency]*(us?1:.45),m=n=>Math.round(n*scale);
 const leg=(depDate,orig,dest,depart,arrive,duration,price,number,airline,stops=0)=>({from:orig,to:dest,departure:depDate+' '+depart,arrival:depDate+' '+arrive,duration,price:m(price),stops,carrier:'Illustrative Air '+airline,flightNumber:'DEMO '+number,travelClass:'Economy'});
 const variants=us?[['05:00','11:25','17:00','19:30',265,255,245,0],['08:00','14:30','18:30','21:00',270,295,280,0],['06:20','14:50','14:00','18:40',390,209,218,1]]:[['06:00','08:20','18:00','20:20',140,99,105,0],['09:00','11:35','16:30','19:05',155,109,112,0],['07:00','11:25','15:00','19:25',265,79,83,1]];
 const flights=variants.map((v,i)=>{let [a,b,c,d,dur,p,q,stops]=v;const outbound=leg(t.start,t.from,t.to,a,b,dur,p,i*2+1,i+1,stops),inbound=leg(t.end,t.to,t.from,c,d,dur,q,i*2+2,i+1,stops);return {id:'f'+(i+1),outbound,inbound,price:outbound.price+inbound.price,duration:outbound.duration+inbound.duration,stops:outbound.stops+inbound.stops,source:'sample'}});
 const hotels=t.includeHotel?baseHotels.map(([name,area,price,rating,capacity,amenities],i)=>{const nightly=m(price),rooms=Math.ceil(t.guests/capacity);return {id:'h'+(i+1),name,area,nightly,total:nightly*t.nights*rooms,rooms,rating,reviews:null,amenities,description:'Fictional sample property for comparison only.',link:null,source:'sample'}}):[];
 return {source:'sample',flights,hotels,guide:guides[t.to]||null,notice:'Fictional sample carriers, hotels, ratings and prices. Sample currency values are illustrative, not current exchange rates.'};
}
