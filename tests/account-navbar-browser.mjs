import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
const base=process.env.BASE_URL||'http://127.0.0.1:3125';
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const email='navbar-test-'+Date.now()+'@example.invalid',password='test-navbar-password',name='Alex Morgan';
 await p.goto(base);await p.getByText('Your journey starts here').waitFor();
 async function desktopAlignment(){
  const bounds=await p.evaluate(()=>{
   const box=s=>document.querySelector(s).getBoundingClientRect();
   const brand=box('.topbar .nav>.wrap, .topbar .nav>a'),links=box('.topbar nav'),account=box('.topbar .nav-auth');
   return {brandLeft:brand.left,brandRight:brand.right,linksLeft:links.left,linksRight:links.right,accountLeft:account.left,accountRight:account.right,width:innerWidth,topDiff:Math.abs((brand.top+brand.height/2)-(links.top+links.height/2))};
  });
  assert.ok(bounds.brandLeft>=24&&bounds.brandLeft<=36);
  assert.ok(bounds.width-bounds.accountRight>=24&&bounds.width-bounds.accountRight<=36);
  assert.ok(bounds.brandRight<bounds.linksLeft);
  assert.ok(bounds.accountLeft-bounds.linksRight>=10&&bounds.accountLeft-bounds.linksRight<=35);
  assert.ok(bounds.topDiff<3);
 }
 await desktopAlignment();
 await p.screenshot({path:'/tmp/tq-navbar-guest.png'});

 async function signIn(register=false,userEmail=email,userName=name){
  await p.getByRole('button',{name:'Sign in',exact:true}).click();
  if(register){await p.getByRole('button',{name:'Create an account',exact:true}).click();await p.getByLabel('Name',{exact:true}).fill(userName)}
  await p.getByLabel('Email',{exact:true}).fill(userEmail);
  await p.getByLabel('Password',{exact:true}).fill(password);
  await p.getByRole('dialog').getByRole('button',{name:register?'Create account':'Sign in',exact:true}).click();
  await p.getByRole('button',{name:userName,exact:true}).waitFor();
 }
 await signIn(true);await desktopAlignment();
 const trigger=p.getByRole('button',{name,exact:true}),panel=p.locator('#account-panel');
 assert.equal(await p.locator('.nav-account .account-avatar').innerText(),'AM');
 assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await p.reload();await trigger.waitFor();assert.equal(await p.getByRole('button',{name:'Sign in',exact:true}).count(),0);
 await trigger.click();assert.equal(await trigger.getAttribute('aria-expanded'),'true');await panel.getByRole('button',{name:'Sign out',exact:true}).waitFor();
 await p.screenshot({path:'/tmp/tq-account-preview.png'});
 await p.keyboard.press('Escape');assert.equal(await trigger.getAttribute('aria-expanded'),'false');assert.ok(await trigger.evaluate(e=>e===document.activeElement));
 await trigger.click();await p.locator('.hero h1').click();assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await trigger.focus();await p.keyboard.press('Enter');await panel.getByRole('link',{name:'My trips',exact:true}).click();await p.locator('#saved').waitFor();assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await trigger.click();await panel.getByRole('button',{name:'Sign out',exact:true}).click();await p.getByRole('button',{name:'Sign in',exact:true}).waitFor();assert.equal(await trigger.count(),0);
 await signIn();await p.setViewportSize({width:390,height:844});await trigger.click();assert.ok(await panel.isVisible());assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:'/tmp/tq-account-mobile.png'});
 await panel.getByRole('button',{name:'Sign out',exact:true}).click();await p.getByRole('button',{name:'Sign in',exact:true}).waitFor();
 const long='A Very Long Account Name For Mobile Layout Testing';
 await signIn(true,'other-'+email,long);const newTrigger=p.getByRole('button',{name:long,exact:true});
 assert.equal(await trigger.count(),0);await newTrigger.click();assert.equal(await panel.locator('strong').innerText(),long);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await newTrigger.click();
 for(const width of [761,900,1200,1920]){await p.setViewportSize({width,height:900});await desktopAlignment();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 assert.deepEqual(errors,[]);
 console.log('PASS: registration, session refresh, login, logout, account switch, menu keyboard and outside dismissal, My trips link, mobile and long names');
}finally{await browser.close()}
