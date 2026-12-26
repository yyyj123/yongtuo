import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'chrome'});
const base=process.env.WEB_BASE||'http://127.0.0.1:8085';
for(const width of [375,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});
 // Browser-only fixture: never stored in the API or database.
 await page.route('**/api/v1/public/home',route=>route.fulfill({json:{data:{categories:Array.from({length:5},(_,i)=>({slug:`layout-fixture-${i}`,title:`Layout test category ${i}`})),featuredArticles:[]}}}));
 await page.goto(base+'/',{waitUntil:'networkidle'});
 await page.waitForFunction(()=>!document.querySelector('.header-tools .icon-button').disabled);
 await page.locator('.locale-link').click();await page.waitForURL('**/en/');await page.waitForFunction(()=>document.querySelectorAll('.company-category-track>a').length===5);await page.waitForLoadState('networkidle');
 assert.equal(await page.locator('.company-category-track>a').first().getAttribute('href'),'/en/categories/layout-fixture-0');
 const next=page.getByRole('button',{name:'Next categories'}),previous=page.getByRole('button',{name:'Previous categories'});
 assert.equal(await previous.getAttribute('aria-disabled'),'true');
 await next.click();await page.waitForFunction(()=>document.querySelector('.company-category-track').scrollLeft>10);
 await previous.click();await page.waitForFunction(()=>document.querySelector('.company-category-track').scrollLeft<1);
 await page.emulateMedia({reducedMotion:'reduce'});
 await next.focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.company-category-track').scrollLeft>10);
 await page.setViewportSize({width:width===375?1440:375,height:900});
 const track=page.locator('.company-category-track');
 await page.waitForFunction(()=>document.querySelector('.company-category-track').scrollLeft>10);
 for(let step=0;step<5;step++){
   const left=await track.evaluate(el=>el.scrollLeft);
   if(left<1)break;
   await previous.click();
   await page.waitForFunction(x=>document.querySelector('.company-category-track').scrollLeft<x,left);
 }
 assert.ok(await track.evaluate(el=>el.scrollLeft<1));
 assert.equal(await previous.getAttribute('aria-disabled'),'true');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.close();
}
await browser.close();console.log('PASS: populated category carousel, mobile/desktop, next/previous and localized links (browser-only fixture)');
