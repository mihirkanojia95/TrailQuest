import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
try {
  for (const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
    const page=await browser.newPage({viewport});
    await page.goto(process.env.BASE_URL||"http://127.0.0.1:3125");
    await page.getByRole("button",{name:"Try Manali example"}).click();
    await page.getByRole("button",{name:"Search trips & generate itinerary"}).click();
    await page.locator("#itinerary").waitFor();
    const photos=page.locator(".day-heading img.day-photo");
    assert.ok(await photos.count()>=3);
    assert.equal(await page.locator(".day-card > .day-photo").count(),0);
    const photo=photos.nth(1);
    await photo.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelectorAll(".day-heading img.day-photo")[1]?.naturalWidth>0);
    const rect=await photo.boundingBox();
    assert.ok(Math.abs(rect.width-(viewport.width===1440?160:76))<1);
    assert.ok(Math.abs(rect.height-(viewport.width===1440?110:54))<1);
    assert.equal(await page.locator(".day-card").count(),5);
    assert.equal(await page.locator(".day-card .day-timeline").count(),5);
    assert.equal(await page.locator(".budget").evaluate(e=>getComputedStyle(e).position),viewport.width===1440?"sticky":"static");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.locator(".day-card").nth(1).evaluate(e=>e.scrollIntoView({behavior:"instant",block:"start"}));
    await page.waitForTimeout(300);
    await page.screenshot({path:`/tmp/tq-itinerary-${viewport.width}.png`});
    await page.close();
  }
  console.log("PASS: compact itinerary thumbnails, timeline, budget and responsive layout");
} finally {await browser.close()}
