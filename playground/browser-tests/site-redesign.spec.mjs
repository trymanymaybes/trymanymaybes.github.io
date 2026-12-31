import {test,expect} from '@playwright/test';
// Match the site's production HTTPS origin; trust only the test server's ephemeral certificate.
// WebKit upgrades insecure asset requests under the production CSP.
test.use({baseURL:'https://127.0.0.1:4174',ignoreHTTPSErrors:true});
const pages=['index.html','thinking.html','characters.html','coding.html','books.html','challenges.html'];
test('redesign pages reflow and navigation remains usable',async({page})=>{
 for(const width of [375,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const route of pages){
   const response=await page.goto('/'+route);
   expect(response.status()).toBe(200);
   await expect(page.locator('h1')).toHaveCount(1);
   await expect.poll(()=>page.evaluate(()=>Boolean(document.querySelector('link[rel="stylesheet"][href="styles.css"]')?.sheet)),{message:route+' loads its stylesheet'}).toBe(true);
   await expect(page.getByRole('navigation',{name:'Main'})).toBeVisible();
   await expect(page.locator('a.skip')).toHaveAttribute('href','#main');
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   expect(overflow,route+' at '+width+'px').toBe(false);
  }
 }
});
test('home uses real example art and entry points',async({page,request})=>{
 await page.goto('/index.html');
 const images=await page.locator('.hero-mosaic img').evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{try{await img.decode();return img.naturalWidth>0;}catch{return false;}})));
 expect(images).toEqual([true,true,true,true]);
 await page.getByRole('link',{name:'Try a challenge'}).click();
 await expect(page).toHaveURL(/challenges\.html$/);
 await page.locator('#preview-next').click();
 await expect(page.locator('#preview-02')).toBeVisible();
 for(const path of ['/challenge-01.pdf','/challenge-11.pdf','/challenge-catalogue.json','/video-catalogue.json','/playground/']){
  expect((await request.get(path)).status()).toBe(200);
 }
});
