// The pictures of the checks, only with SHOTS=1: in .context/testing/brisa-shots, outside git. Delete them once seen.
import {join} from 'node:path'
import {testing} from '../../../skills/make-game/template/dev/scratch.mjs'
let told=false
export function picture(name){
 const folder=join(testing(),'brisa-shots')
 if(!told)console.log('pictures in '+folder)
 told=true
 return join(folder,name+'.jpg')
}
