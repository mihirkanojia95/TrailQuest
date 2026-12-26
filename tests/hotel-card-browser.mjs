import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:1440,height:1000}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.BASE_URL||'http://127.0.0.1:3125');
 await p.getByRole('button',{name:'Try Chicago example'}).click();
 await p.getByRole('button',{name:'Search trips & generate itinerary'}).click();await p.locator('#results').waitFor();
 const flight=p.locator('.flight-card'),hotel=p.locator('.hotel-card');
 const orig=await hotel.evaluateAll(cs=>cs.map(c=>c.dataset.optionId));
 const selectedFlight=await p.locator('.flight-card.selected').getAttribute('data-option-id');
 await flight.nth(1).locator('h3').click();
 assert.equal(await p.locator('.flight-card.selected').getAttribute('data-option-id'),selectedFlight);
 for(const [i,area] of [[1,'.hotel-top img'],[2,'h3'],[3,'.hotel-price'],[0,'.amenities']]){
  const promise=p.waitForResponse(r=>r.url().endsWith('/api/trips/customize'));
  await hotel.nth(i).locator(area).click();
  assert.ok((await promise).ok());
  await hotel.nth(i).locator('[aria-pressed="true"]').waitFor();
  assert.equal(await hotel.nth(i).evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(86, 173, 145)');
  assert.equal(await p.locator('.hotel-card.selected').count(),1);
  assert.deepEqual(await hotel.evaluateAll(cs=>cs.map(c=>c.dataset.optionId)),orig);
 }
 await hotel.nth(1).getByRole('button',{name:'View details'}).click();
 await p.getByRole('dialog').waitFor();
 assert.equal(await hotel.nth(0).evaluate(e=>e.classList.contains('selected')),true);
 await p.keyboard.press('Escape');
 await hotel.nth(1).locator('.hotel-top img').click();await hotel.nth(1).locator('[aria-pressed="true"]').waitFor();
 await p.evaluate(()=>document.querySelector('.hotel-grid').scrollIntoView({behavior:'instant',block:'start'}));await p.waitForTimeout(400);await p.screenshot({path:'/tmp/tq-clickable-hotel.png'});
 const food=p.locator('.carousel-panel').nth(1).locator('.guide-card');
 for (let i=0;i<6;i++){
  await food.nth(i).scrollIntoViewIfNeeded();
  await food.nth(i).locator('img').waitFor({state:'visible'});
  await food.nth(i).locator('img').evaluate(img=>img.decode());
  assert.ok(await food.nth(i).locator('img').evaluate(img=>img.naturalWidth>0));
 }
 assert.equal(await food.nth(4).locator('img').getAttribute('src'),'/media/chi-breakfast.webp');
 assert.equal(await food.nth(5).locator('img').getAttribute('src'),'/media/chi-dinner.webp');
 await p.evaluate(()=>document.querySelectorAll('.carousel-panel')[1].scrollIntoView({behavior:'instant',block:'start'}));await p.waitForTimeout(400);await p.screenshot({path:'/tmp/tq-chicago-food.png'});
 await food.nth(4).click();await p.locator('#detail').waitFor();await p.locator('#detail img').evaluate(img=>img.decode());assert.ok(await p.locator('#detail').getByText('Illustrative food photo, not a specific Chicago restaurant.').isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS: hotel image, heading, price and amenities select the same stable card. Flight card behavior unchanged. Hotel details and all 6 Chicago food photos verified.');
}finally{await b.close()}
