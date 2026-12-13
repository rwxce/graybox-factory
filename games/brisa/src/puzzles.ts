import {vesper} from './chapter'
import {ping} from './echo'
import {copy,story} from './language'
import './puzzles.css'

const missions = [
  ['Reactor', copy.power, copy.wire],
  [copy.rooms[1], copy.water, copy.levels],
  [copy.comms, copy.signal, copy.tuning],
  [copy.bridge, copy.plot, copy.route],
  ...copy.jobs.map((name,i)=>[i===3?"NOVA":copy.rooms[15+i],name,copy.hints[i]])
]

if(vesper){
 missions[0][0]=story.rooms[0]
 missions[1]=[story.rooms[1],story.chronology,story.order]
 missions[2][0]=story.rooms[2]
 missions[3]=[story.rooms[3],story.match,story.pairs]
}

export function puzzle(index: number, success: () => void, cancel: () => void): void {
  if (document.querySelector('.bz-console')) return
  const [area, title, hint] = missions[index]
  const panel = document.createElement('section')
  panel.className = 'bz-console'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', title)
  panel.innerHTML = `<div class="bz-shell">
    <div class="bz-info">
      <div class="bz-id">${index<4?'0'+(index+1):index===7?'04':'NOVA'} &nbsp; / &nbsp; ${area}</div>
      <h2>${title}</h2><p>${hint}</p>
    </div>
    <button class="bz-close" aria-label="${copy.close}">×</button>
    <div class="bz-work"></div>
    <div class="bz-state" role="status"></div>
  </div>`
  document.body.append(panel)
  const work = panel.querySelector<HTMLElement>('.bz-work')!
  const state = panel.querySelector<HTMLElement>('.bz-state')!
  const close = panel.querySelector<HTMLButtonElement>('.bz-close')!
  const resize=new ResizeObserver(()=>redraw())
  let redraw=()=>{}
  function overlay(svg:SVGSVGElement, pads:HTMLButtonElement[]){
    const rect=svg.getBoundingClientRect()
    return (i:number,edge=0)=>{
      const b=pads[i].getBoundingClientRect()
      return [b.left-rect.left+b.width*(1+edge)/2,b.top-rect.top+b.height/2]
    }
  }
  let completed = false
  function leave() {
    window.removeEventListener('keydown', onKey, true)
    resize.disconnect()
    panel.remove()
    if (completed) success()
    else cancel()
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && !completed) {
      e.stopPropagation()
      leave()
    }
    if (e.key === 'Tab') {
      const buttons = Array.from(panel.querySelectorAll<HTMLElement>('button:enabled,input'))
      const i = buttons.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      buttons[(i + buttons.length + (e.shiftKey ? -1 : 1)) % buttons.length]?.focus()
    }
  }
  function status(label: string, solved: boolean) {
    if (completed) return
    state.textContent = label
    if (!solved) return
    completed = true
    close.disabled = true
    work.inert = true
    panel.classList.add('bz-done')
    state.textContent = copy.solved[index]
    window.setTimeout(leave, 850)
  }
  close.onclick = leave
  window.addEventListener('keydown', onKey, true)
  close.focus({preventScroll:true})

  if(vesper&&index===1){
    const sequence=[2,0,1]
    work.innerHTML='<div class="chronicle">'+sequence.map(i=>'<button>'+story.events[i]+'</button>').join('')+'</div>'
    const pads=Array.from(work.querySelectorAll('button'))
    let count=0
    pads.forEach((pad,i)=>pad.onclick=()=>{
      if(sequence[i]===count){
        pad.disabled=true;pad.textContent='0'+(++count)+'  /  '+story.events[sequence[i]]
        ping(240+count*90)
      }else{
        count=0;ping(77)
        pads.forEach((p,j)=>{p.disabled=false;p.textContent=story.events[sequence[j]]})
      }
      status(count+' / 3',count===3)
    })
    status('0 / 3',false)
    return
  }
  if(vesper&&index===3){
    const voices=[0,1,2,1,2,0]
    work.innerHTML='<div class="voices">'+voices.map((voice,i)=>{
      const trace=Array.from({length:26},(_,j)=>{
        const h=2+Math.abs(Math.sin(j*.55+voice)*Math.cos(j*(voice+1)*.22))*16
        return `<path d="M${j*4+2} ${20-h}v${2*h}"/>`
      }).join('')
      return `<button aria-label="${story.match} ${i+1}"><svg viewBox="0 0 106 40">${trace}</svg>0${i+1}</button>`
    }).join('')+'</div>'
    const pads=Array.from(work.querySelectorAll('button'))
    let first=-1,count=0
    pads.forEach((pad,i)=>pad.onclick=()=>{
      const v=voices[i]
      ping(199+110*v,.36,.046,87);ping(145+50*v,.23,.043,273,.19)
      if(first===-1){first=i;pad.classList.add('picked');return}
      pads[first].classList.remove('picked')
      if(i!==first&&voices[first]===v){pads[first].disabled=pad.disabled=true;count++}
      else ping(69)
      first=-1;status(count+' / 3',count===3)
    })
    status('0 / 3',false)
    return
  }
  if(index>=4){
    const symbols=['◈','✚','▲','≋']
    const buttons=(labels:string[])=>labels.map((v,i)=>'<button data-slot="'+i+'">'+v+'</button>').join('')
    const pads=()=>Array.from(work.querySelectorAll('button'))
    const report=(n:number,total=3)=>{ping(240+90*n,.12,.038);status(n+' / '+total,n===total)}
    if(index===4){
      const right=[2,0,1]
      work.innerHTML='<div class="sockets"><div>'+buttons(symbols.slice(0,3))+'</div><svg ></svg><div>'+buttons(right.map(i=>symbols[i]))+'</div></div>'
      const socket=pads()
      const svg=work.querySelector('svg')!
      const links:number[][]=[]
      redraw=()=>{
        const point=overlay(svg,socket)
        svg.innerHTML=links.map(([l,r])=>{
          const [x,y]=point(l,1),[u,v]=point(r,-1),mid=(x+u)/2
          return `<path d="M${x} ${y} C${mid} ${y} ${mid} ${v} ${u} ${v}"/>`
        }).join('')
      }
      resize.observe(svg)
      let first=-1,count=0
      socket.forEach((b,i)=>b.onclick=()=>{
        if(first===-1||Math.floor(first/3)===Math.floor(i/3)){
          socket[first]?.classList.remove('picked');first=i;b.classList.add('picked');ping(390);return
        }
        const l=Math.min(first,i),r=Math.max(first,i)-3
        socket[first].classList.remove('picked');first=-1
        if(right[r]!==l){ping(74);return}
        socket[l].disabled=b.disabled=socket[r+3].disabled=true
        links.push([l,r+3]);redraw()
        report(++count)
      })
      report(0)
    }else if(index===5){
      work.innerHTML='<div class="dials">'+buttons(['','',''])+'</div>'
      const target=[2,5,3],values=[0,0,0]
      pads().forEach((b,i)=>{
        b.setAttribute('aria-label',copy.turn+' '+(i+1))
        b.innerHTML='<i style="transform:rotate('+target[i]*60+'deg)">▼</i><b></b>'
        b.onclick=()=>{
          values[i]=(values[i]+1)%6
          b.querySelector('b')!.style.transform='rotate('+values[i]*60+'deg)'
          b.classList.toggle('picked',values[i]===target[i])
          report(values.filter((v,j)=>v===target[j]).length)
        }
      })
      report(0)
    }else if(index===6){
      const seq=[2,0,3,1,0,2]
      work.innerHTML='<div class="tape"></div><div class="codes">'+buttons(symbols)+'</div>'
      let n=0
      const draw=()=>{work.querySelector('.tape')!.innerHTML=seq.map((v,i)=>'<span class="'+(i<n?'lit':'')+'">'+symbols[v]+'</span>').join('');report(n,seq.length)}
      pads().forEach((b,i)=>b.onclick=()=>{n=seq[n]===i?n+1:0;draw()})
      draw()
    }else{
      const glow=[false,true,false]
      work.innerHTML='<div class="crystals">'+buttons(['◇','◇','◇'])+'</div>'
      const draw=()=>{
        pads().forEach((b,i)=>{b.classList.toggle('picked',glow[i]);b.textContent=glow[i]?'◈':'◇'})
        report(glow.filter(Boolean).length)
      }
      pads().forEach((b,i)=>b.onclick=()=>{for(const k of [i,(i+1)%3])glow[k]=!glow[k];draw()})
      draw()
    }
    return
  }
  if (index === 0) {
    // Ports in clockwise order. Power propagates only across matching pairs.
    const turns = [1, 0, 3, 1, 1, 0, 3, 1, 0]
    const routes = [[3,1],[3,1],[3,2],[1,2],[3,1],[0,3],[0,1],[3,1],[3,1]]
    const coords = [[24,0],[48,24],[24,48],[0,24]]
    const delta = [-3,1,3,-1]
    work.innerHTML = '<div class="bz-wire"></div>'
    const grid = work.firstElementChild!
    const cells = routes.map(([a,b], i) => {
      const cell = document.createElement('button')
      cell.setAttribute('aria-label', copy.turn+' ' + (i+1))
      cell.innerHTML = `<svg viewBox="0 0 48 48"><path d="M${coords[a]} L24 24 L${coords[b]}"/><circle cx="24" cy="24" r="5"/></svg>`
      cell.onclick = () => { turns[i]++; update() }
      grid.append(cell)
      return cell
    })
    function update() {
      const ends = routes.map((pair,i) => pair.map(p => (p+turns[i])%4))
      const live = new Set<number>()
      if (ends[0].includes(3)) live.add(0)
      for (const i of live) {
        for (const d of ends[i]) {
          if ((d === 1 && i%3 === 2) || (d === 3 && i%3 === 0)) continue
          const j = i + delta[d]
          if (ends[j]?.includes((d+2)%4)) live.add(j)
        }
      }
      cells.forEach((cell,i) => {
        cell.classList.toggle('bz-live', live.has(i))
        cell.querySelector('svg')!.style.transform = 'rotate(' + turns[i]*90 + 'deg)'
      })
      status(live.size + ' / 9 '+copy.live, live.size === 9 && ends[8].includes(1))
    }
    update()
  }

  if (index === 1) {
    const levels = [7,1,4], targets = [4,5,3]
    work.innerHTML = '<div class="bz-tanks">' + targets.map((goal,i) =>
      `<div><button aria-label="${copy.add} ${i+1}">+</button>
       <div class="bz-tank"><i></i><b style="bottom:${goal*12.5}%"></b></div>
       <span></span><button aria-label="${copy.remove} ${i+1}">−</button></div>`
    ).join('') + '</div>'
    const tanks = Array.from(work.querySelectorAll<HTMLElement>('.bz-tanks > div'))
    function balance() {
      const left = 12 - levels.reduce((a,b) => a+b)
      tanks.forEach((tank,i) => {
        tank.querySelector('i')!.style.height = levels[i]*12.5+'%'
        tank.querySelector('span')!.textContent = levels[i]+' / '+targets[i]+' L'
        tank.classList.toggle('bz-live',levels[i] === targets[i])
        const [add,remove] = tank.querySelectorAll('button')
        add.disabled = !left || levels[i] === 8
        remove.disabled = !levels[i]
        add.onclick = () => { levels[i]++; balance() }
        remove.onclick = () => { levels[i]--; balance() }
      })
      status(copy.reserve+' · '+left+' L', levels.every((v,i) => v === targets[i]))
    }
    balance()
  }

  if (index === 2) {
    work.innerHTML = `<div class="bz-scope">
      <svg viewBox="0 0 320 100"><path/><path/></svg>
      <label>${copy.frequency} <output></output><input type="range" min="1" max="9" value="2"></label>
      <label>${copy.amplitude} <output></output><input type="range" min="1" max="9" value="8"></label>
    </div>`
    const [freq,amp] = work.querySelectorAll('input')
    const [wave,target] = work.querySelectorAll('path')
    function trace(f:number,a:number) {
      return Array.from({length:321},(_,x) => (x?'L':'M') + x + ' ' + (50 + a*5*Math.sin(x*f*Math.PI/160)).toFixed(2)).join('')
    }
    target.setAttribute('d',trace(5,4))
    function tune() {
      const f = Number(freq.value), a = Number(amp.value)
      wave.setAttribute('d',trace(f,a))
      work.querySelectorAll('output').forEach((tag,i) => { tag.value = String(i?a:f) })
      const score = 100 - 10 * (Math.abs(f-5)+Math.abs(a-4))
      status(copy.sync+' · '+score+' %',score === 100)
    }
    freq.oninput = amp.oninput = tune
    tune()
  }

  if (index === 3) {
    const route = [12], beacons = [4,10], rocks = [1,6,13,15]
    work.innerHTML = '<div class="bz-chart"><svg><polyline/></svg></div><button class="bz-back">↶ &nbsp; '+copy.undo+'</button>'
    const grid = work.firstElementChild!
    const back = work.querySelector<HTMLButtonElement>('.bz-back')!
    const cells = Array.from({length:16},(_,i) => {
      const cell = document.createElement('button')
      cell.textContent = rocks.includes(i) ? '✹' : i===3 ? '★' : beacons.includes(i) ? '◈' : '·'
      if (rocks.includes(i)) cell.className = 'bz-rock'
      else if (i===3 || beacons.includes(i)) cell.className = 'bz-goal'
      cell.setAttribute('aria-label', (i===3 ? copy.dest : beacons.includes(i) ? copy.beacon : copy.point)+' '+(i+1))
      cell.onclick = () => { route.push(i); plot() }
      grid.append(cell)
      return cell
    })
    const svg=grid.querySelector('svg')!
    redraw=()=>{
      const point=overlay(svg,cells)
      svg.querySelector('polyline')!.setAttribute('points',route.map(i=>point(i).join(',')).join(' '))
    }
    resize.observe(svg)
    function plot() {
      const here = route[route.length-1]
      const count = beacons.filter(b => route.includes(b)).length
      redraw()
      cells.forEach((cell,i) => {
        const distance = Math.abs(i%4-here%4)+Math.abs(Math.floor(i/4)-Math.floor(here/4))
        cell.disabled = distance!==1 || rocks.includes(i) || route.includes(i) || (i===3 && count<2)
        cell.classList.toggle('bz-live',route.includes(i))
        cell.classList.toggle('bz-here',here===i)
      })
      back.disabled = route.length === 1
      status(count+' / 2 '+copy.beacons+' · '+(count===2?copy.go:copy.via),here===3)
    }
    back.onclick = () => { route.pop(); plot() }
    plot()
  }
}
