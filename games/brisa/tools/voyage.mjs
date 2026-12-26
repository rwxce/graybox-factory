import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
export async function dismiss(page){
 await page.waitForSelector('#dialogue')
 for(let i=0;i<60&&await page.isVisible('#dialogue');i++)await page.keyboard.press('Enter')
 assert(!await page.isVisible('#dialogue'))
}
export async function sail(page){
 await page.waitForSelector('#act')
 await page.click('#act')
 assert(await page.isDisabled('#depart'))
 await page.click('[data-world="Lumen"]')
 if(process.env.SHOTS)await page.screenshot({path:picture('ports')})
 await page.click('#depart')
 await page.waitForSelector('#transit')
 assert.match(await page.innerText('#transit'),/LUMEN/)
 await encounter(page)
}
export async function encounter(page){
 await page.waitForSelector('#dialogue',{timeout:125000})
 assert.match(await page.innerText('#transit'),/SOS/)
 if(process.env.SHOTS)await page.screenshot({path:picture('wreck')})
 await dismiss(page)
 await page.waitForSelector('#outro')
}
