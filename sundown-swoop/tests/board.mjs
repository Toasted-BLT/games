// The leaderboard and the shadow, on a computer, a phone and a sideways phone, using the pretend rivals in board.js.
// node sundown-swoop/tests/board.mjs
import { inBrowser, PHONE, noSideScroll, check, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';
await inBrowser([['d',{viewport:{width:1280,height:720}}],['p',PHONE],['w',{viewport:{width:844,height:390},hasTouch:true,isMobile:true}]].map(([n,view])=>({name:n,view,init,run:async(page,url)=>{
 const fits=async(sel,w)=>{const b=await page.locator(sel).boundingBox();check(`${n}: ${w}`,b.y>=0&&b.y+b.height<=view.viewport.height,Math.round(b.y+b.height));};
 await page.addInitScript(()=>{if(!localStorage['sds-save']){const best={};['barley','violet','copper','whistle','puddle','thunder'].forEach((r,i)=>best[r]={left:24-i*3,suns:2,bird:'florence'});localStorage['sds-save']=JSON.stringify({bird:'pip',route:'violet',best,volleys:9})}});
 await open(page,url);await page.waitForTimeout(100);await page.evaluate(()=>pump(1));await noSideScroll(page,n+' menu');await page.click('[data-route=violet]');await noSideScroll(page,n+' birds');await fits('#bGo','Fly on screen');await fits('#race','race row on screen');
 await page.click('#bShadow');check(n+': switch is remembered',await page.evaluate(()=>JSON.parse(localStorage['sds-save']).shadow===true));
 await page.click('#bBoard');await page.waitForSelector('#board');check(n+': ten rows',await page.locator('#board tr').count()===10);await noSideScroll(page,n+' board');await page.click('#card .go');check(n+': board closes',!(await page.isVisible('#over')));
 await page.click('#bGo');const r=await page.evaluate(()=>{pump(12,()=>{sds.set({holding:sds.pilot()})});return{x:sds.ghost.x,me:sds.bird.x,rival:!!sds.rival}});check(n+': the shadow is flying',r.rival&&r.x>1000,JSON.stringify(r));
 await page.evaluate(()=>pump(120,()=>{sds.set({holding:sds.pilot()});return sds.state==='done'}));await noSideScroll(page,n+' result');
 const t=await page.evaluate(()=>[sds.day,sds.route.day-sds.left]);check(n+': time is daylight used',Math.abs(t[0]-t[1])<1e-9);
 await page.fill('#place input','Rosa');await page.click('#place button');await page.waitForFunction(()=>document.querySelector('#place [role=alert]').textContent);check(n+': a taken name is refused',true);
 await page.fill('#place input','Mimp p');await page.press('#place input','Enter');await page.waitForSelector('#place .link');check(n+': typing m and p does not mute or pause',await page.evaluate(()=>!sds.save.mute&&!sds.paused));
 await fits('#cMenu','result buttons fit');await page.click('#place .link');await page.waitForSelector('#board .me');
 await page.click('#card .go');await page.click('#cAgain');await page.evaluate(()=>pump(1));await page.click('#bPause');await page.click('#cShadow');check(n+': the shadow can be hidden while paused',await page.evaluate(()=>!sds.save.shadow));
}})));report();
