import assert from 'node:assert/strict'
export async function dismiss(page){
 await page.waitForSelector('#dialogue')
 for(let i=0;i<60&&await page.isVisible('#dialogue');i++)await page.keyboard.press('Enter')
 assert(!await page.isVisible('#dialogue'))
}
export async function sail(page,port=0){
 await page.waitForSelector('#act')
 await page.click('#act')
 assert(await page.isDisabled('#depart'))
 await page.click('[data-port="'+port+'"]')
 if(process.env.SHOTS)await page.screenshot({path:'/tmp/ports.jpg'})
 await page.click('#depart')
 await page.waitForSelector('#transit')
 assert.match(await page.innerText('#transit'),/LUMEN/)
 await encounter(page)
}
export async function encounter(page){
 await page.waitForSelector('#dialogue',{timeout:125000})
 assert.match(await page.innerText('#transit'),/SOS/)
 if(process.env.SHOTS)await page.screenshot({path:'/tmp/wreck.jpg'})
 await dismiss(page)
 await page.waitForSelector('#outro')
}
