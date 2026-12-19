import './style.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Engine, settings } from './engine'
import { $, names, number, state, setupChapters, drawUI } from './chapters'
import { Score } from './audio'
import type { Frame } from './types'

gsap.registerPlugin(ScrollTrigger)
history.scrollRestoration='manual'
window.scrollTo(0,0)
const stage=$('stage'), canvas=$<HTMLCanvasElement>('screen')
const indexMenu=$<HTMLDialogElement>('index'), preferences=$<HTMLDialogElement>('preferences')
const motion=$<HTMLInputElement>('motion'), audio=$<HTMLInputElement>('audio')
const cinema=$('cinema'), seek=$<HTMLInputElement>('seek')
const score=new Score()
const labels=[0,.32,.32,.32,.265,.34,.38,.47,.83]
const duration=108
let engine:Engine|undefined
let pos=0,goal=0,active=-1,elapsed=0,previous=performance.now(),began=0
let show=false,paused=false,preparing=false,muted=true,ready=false
let aimX=0,aimY=0,x=0,y=0,down=false,pressed=false
let notifyId=0,hideId=0,loadingId=0,preparation=0
let filmTime=0,still=-1
let w=stage.clientWidth,h=stage.clientHeight
let skip:gsap.core.Tween | undefined
const reduceQuery=matchMedia('(prefers-reduced-motion: reduce)')
motion.checked=reduceQuery.matches

function notify(message:string,ms=3100){
  clearTimeout(notifyId)
  const el=$('notice');el.textContent=message;el.style.opacity=message?'1':'0'
  notifyId=window.setTimeout(()=>el.style.opacity='0',ms)
}
function loading(value:boolean) {
  clearTimeout(loadingId)
  if(value)loadingId=window.setTimeout(()=>$('loading').classList.remove('done'),180)
  else $('loading').classList.add('done')
}
function fallback(error:unknown){
  console.warn('Stills mode',error)
  engine=undefined
  document.documentElement.classList.add('stills')
  $('render-mode').textContent='Showing stills. WebGL 2 is unavailable. You can still explore the chapters and financial simulations.'
  $('quality').hidden=true
  preferences.querySelector('h2')!.hidden=true
  notify('WebGL 2 unavailable. Showing chapter stills.',5200)
}
function displayStill(i:number,p:number) {
  const n=i===0&&w/h<.9?11:i===4&&p>.6?9:i===2&&!state.bull?10:i
  if(n===still)return
  still=n
  canvas.style.backgroundImage='url("./stills/'+n+'.webp")'
}

try{engine=new Engine(canvas)}catch(e){fallback(e)}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  fallback('The graphics context was lost.')
})
canvas.addEventListener('webglcontextrestored',()=>{
  try {
    engine=new Engine(canvas)
    document.documentElement.classList.remove('stills')
    canvas.style.backgroundImage=''
    $('quality').hidden=false
    preferences.querySelector('h2')!.hidden=false
    choose(0)
    void load(active)
  } catch(e){ fallback(e) }
})

const svg=(path:string)=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
function icon(name:string,label:string,path:string){
  const button=$(name)
  button.setAttribute('aria-label',label)
  button.setAttribute('title',label)
  button.innerHTML=svg(path)
}
function sound(on:boolean){
  if(on && typeof AudioContext==='undefined'){
    notify('Audio is unavailable in this browser.')
    on=false
  }
  muted=!on
  score.enable(on&&!(show&&paused))
  audio.checked=on
  $('sound-text').textContent=on?'Sound on':'Sound off'
  const label=on?'Turn off sound':'Turn on sound'
  $('sound').setAttribute('aria-label',label)
  $('sound').setAttribute('aria-pressed',String(on))
  icon('movie-sound',label,'M3 9v6h4l5 4V5L7 9H3Z '+(on?'M16 8q4 4 0 8M19 4q7 8 0 16':'M16 9l6 6m0-6-6 6'))
}
sound(false)
$('sound').onclick=$('movie-sound').onclick=()=>sound(muted)
audio.onchange=()=>sound(audio.checked)
const reduce=()=>{
  document.documentElement.classList.toggle('reduce',motion.checked)
  if(motion.checked){aimX=x=aimY=y=0}
}
motion.onchange=reduce;reduce()
reduceQuery.onchange=()=>{motion.checked=reduceQuery.matches;reduce()}

function fullscreenIcon(){
  if(document.fullscreenElement)icon('full','Exit fullscreen','M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3')
  else icon('full','Enter fullscreen','M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')
}
async function fullscreen(){
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen({navigationUI:'hide'})
  }catch{notify('Fullscreen is unavailable in this browser window.')}
}
document.addEventListener('fullscreenchange',fullscreenIcon)
$('full').onclick=fullscreen
if(!document.fullscreenEnabled)$('full').hidden=true
function choose(id:number) {
  if(!engine)return
  engine.setSetting(id)
  Array.from($('quality').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(id===j)))
  $('render-mode').textContent= id===0 ? 'Auto adjusts detail and resolution to keep motion smooth.' :
    ['','Lower resolution with simpler reflections.','Balanced resolution with cinematic lighting.','Full resolution up to 4K with cinematic lighting.'][id]
}
settings.forEach((label,id)=>{
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=()=>choose(id)
  $('quality').append(b)
})
choose(0)
function showMenu(menu:HTMLDialogElement){
  if(preparing||show)return
  skip?.kill()
  menu.showModal()
  document.documentElement.classList.add('dialog-open')
}
$('chapters').onclick=()=>showMenu(indexMenu)
$('settings').onclick=()=>showMenu(preferences)
for(const d of [preferences,indexMenu]){
  d.querySelector<HTMLButtonElement>('.close')!.onclick=()=>d.close()
  d.onclick=e=>{if(e.target===d)d.close()}
  d.onclose=()=>document.documentElement.classList.remove('dialog-open')
}

let loadingScene=-1
function load(i:number){
  if(!engine||i<0||i>8)return
  return engine.load(i).catch(fallback)
}
function queue(i:number) {
  if(!engine||i<0||i>8)return
  engine.load(i).catch(e=>console.warn('Prefetch failed',e))
}
function requestFrameScene(i:number){
  if(loadingScene===i)return
  loadingScene=i
  loading(true)
  void load(i)?.finally(()=>{
    if(i===loadingScene){loadingScene=-1;loading(false)}
  })
}

const track=ScrollTrigger.create({
  trigger:'#scroll-track', start:'top top',end:'bottom bottom',
  onUpdate(self){if(!show&&!preparing)goal=self.progress*9}
})
function scroll(v:number) {
  goal=Math.min(9,Math.max(0,v))
  window.scrollTo(0,goal*ScrollTrigger.maxScroll(window)/9)
  ScrollTrigger.update()
}
function cut(){
  if(motion.checked)return
  gsap.fromTo('#curtain',{opacity:.85},{opacity:0,duration:.47,ease:'power1.out',overwrite:true})
}
function jump(i:number,offset=labels[i]) {
  indexMenu.close()
  if(i<0||i>=9||show||preparing)return
  skip?.kill()
  state.artifact=-1
  cut()
  scroll(i+offset)
  pos=goal
  void load(i)
}
function travel(to:number) {
  if(show||preparing)return
  skip?.kill()
  const time={p:pos}
  skip=gsap.to(time,{p:to,ease:'power2.inOut',duration:motion.checked?0:Math.min(2.25,Math.abs(to-pos)*2.3),
    onUpdate(){scroll(time.p)},onComplete(){skip=undefined}})
}
$('home').onclick=()=>jump(0)
setupChapters(jump)
$('scroll').onclick=()=>{
  if(active===8)jump(0)
  else if(active===4 && pos<4.66)travel(4.88)
  else travel(active+1+labels[active+1])
}
window.addEventListener('wheel',()=>skip?.kill(),{passive:true})
window.addEventListener('touchstart',()=>skip?.kill(),{passive:true})
function pointer(e:PointerEvent){
  if(show||motion.checked||indexMenu.open||preferences.open)return
  const rect=canvas.getBoundingClientRect()
  aimX=2*(e.clientX-rect.x)/w-1
  aimY=1-2*(e.clientY-rect.y)/h
}
let startX=0,startY=0
canvas.onpointerdown=e=>{
  if(show||preparing)return
  pointer(e)
  startX=e.clientX;startY=e.clientY
  canvas.setPointerCapture(e.pointerId)
  down=true
  pressed=true
}
function release(e:PointerEvent){
  if(down && Math.hypot(startX-e.clientX,startY-e.clientY)<8 && e.type==='pointerup'){
    const rect=canvas.getBoundingClientRect()
    engine?.chapters[active]?.pick?.((e.clientX-rect.x)*2/w-1,1-(e.clientY-rect.y)*2/h,state)
  }
  down=false
  if(e.pointerType==='touch')aimX=aimY=0
}
canvas.onpointerup=canvas.onpointercancel=release
canvas.onlostpointercapture=()=>down=false
window.addEventListener('pointermove',e=>{
  if(show) {if(e.pointerType!=='touch')revealPlayer();return}
  pointer(e)
  if(e.target===canvas&&!down)canvas.style.cursor=engine?.chapters[active]?.hover?.(aimX,aimY)?'pointer':active===1||active===3?'grab':''
})
window.addEventListener('blur',()=>{down=false;aimX=0;aimY=0})

function updateClock(){
  seek.value=String(filmTime)
  seek.style.setProperty('--amount',filmTime/1.08+'%')
  $('elapsed').textContent=number(Math.floor(filmTime/60))+':'+number(Math.floor(filmTime%60))
}
function revealPlayer(){
  if(!show||cinema.classList.contains('locked'))return
  cinema.classList.add('visible')
  clearTimeout(hideId)
  if(!paused)hideId=window.setTimeout(()=>cinema.classList.remove('visible'),2100)
}
function pause(on:boolean){
  paused=on
  if(!on){
    if(filmTime>=duration)filmTime=0
    began=performance.now()-filmTime*1000
  }
  score.enable(!muted&&!paused)
  icon('pause',paused?(filmTime>=duration?'Replay film':'Resume film'):'Pause film',on?'M6 4v16l13-8Z':'M8 5v14m8-14v14')
  revealPlayer()
}
async function play(){
  if(!ready||show||preparing)return
  skip?.kill()
  const id=++preparation
  preparing=true
  loading(true)
  notify('')
  try{await engine?.prepare()}catch(e){fallback(e)}
  if(id!==preparation)return
  preparing=false;show=true;filmTime=0;pos=0
  score.reset()
  down=false;x=aimX=y=aimY=0
  state.artifact=-1
  stage.classList.add('film')
  document.documentElement.classList.add('showing')
  cinema.hidden=false
  pause(false);updateClock()
  cinema.classList.remove('visible')
  sizing()
  cut()
  loading(false)
}
function exitFilm(){
  preparation++
  if(preparing){preparing=false;loading(false);return}
  if(!show)return
  show=paused=false
  clearTimeout(hideId)
  document.documentElement.classList.remove('showing')
  stage.classList.remove('film')
  cinema.classList.remove('locked')
  cinema.hidden=true
  sizing()
  track.refresh()
  scroll(pos)
  score.enable(!muted)
}
$('play').onclick=play
$('exit').onclick=exitFilm
$('pause').onclick=()=>pause(!paused)
seek.oninput=()=>{
  filmTime=seek.valueAsNumber
  began=performance.now()-filmTime*1000
  updateClock()
  if(paused&&filmTime<duration)icon('pause','Resume film','M6 4v16l13-8Z')
  revealPlayer()
}
stage.addEventListener('click',e=>{
  if(!show||e.target!==canvas)return
  if(cinema.classList.contains('visible')||paused)pause(!paused)
  else revealPlayer()
})
cinema.addEventListener('focusin',revealPlayer)
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||preferences.open||indexMenu.open)return
  if(e.code==='Escape'){
    if(show||preparing)exitFilm()
    else if(state.artifact>=0)state.artifact=-1
    return
  }
  if(e.code==='KeyM')sound(muted)
  if(e.code==='KeyF')void fullscreen()
  if(show){
    if(e.code==='KeyH'){
      clearTimeout(hideId)
      cinema.classList.toggle('locked')
      cinema.classList.remove('visible')
    }
    if(e.code==='Space'&&!e.repeat){
      e.preventDefault();pause(!paused)
    }
    if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
      e.preventDefault();seek.value=String(filmTime+(e.code==='ArrowRight'?5:-5))
      seek.dispatchEvent(new Event('input'))
    }
    if(e.code==='Tab')revealPlayer()
    return
  }
  if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
    e.preventDefault()
    jump((active+(e.code==='ArrowRight'?1:8))%9)
  }else if(e.code==='KeyC')showMenu(indexMenu)
})
function sizing(){
  w=stage.clientWidth
  h=stage.clientHeight
}
new ResizeObserver(sizing).observe(stage)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&show&&!paused)pause(true)
  previous=performance.now()
})

let lastRender=0
function frame(now:number) {
  requestAnimationFrame(frame)
  if(document.hidden||preparing||indexMenu.open||preferences.open)return
  const reduced=motion.checked
  const interval=(now-lastRender)*.001
  if(!show && reduced && interval<.083 && Math.abs(pos-goal)<.0001)return
  // Throttle only software WebGL. The scroll and film clocks stay independent.
  if(engine?.software&&interval<(active===0?.045:.068))return
  const dt=Math.min(.16,Math.max(.001,interval))
  lastRender=now
  if(show){
    if(!paused){
      filmTime=Math.min(duration,(now-began)/1000)
      if(filmTime>=duration){pause(true);cinema.classList.remove('visible')}
    }
    pos=Math.max(0,filmTime/12)
    if(cinema.classList.contains('visible')||paused)updateClock()
  } else {
    const blend=reduced?1:1-Math.exp(-10*dt)
    pos+=blend*(goal-pos)
    if(Math.abs(pos-goal)<.0005)pos=goal
    elapsed+=Math.min(.1,(now-previous)*.001)
    previous=now
  }
  const i=Math.min(8,Math.max(0,Math.floor(pos))),p=pos-i
  if(engine&&!engine.chapters[i]){requestFrameScene(i);return}
  if(i!==active){
    if(active>=0 && Math.abs(active-i)===1 && (!engine||!engine.quality||!engine.full))cut()
    active=i
    stage.dataset.chapter=String(i+1)
    canvas.style.cursor=''
    queue(i+1)
    if(i===1)queue(3)
  }
  const ease=1-Math.exp(-dt*5.4)
  x+=(aimX-x)*ease;y+=(aimY-y)*ease
  const f:Frame={
    p,t:reduced?0:show?filmTime:elapsed,dt:show&&paused?0:dt,
    w,h,quality:engine?.quality??0,
    x:show||reduced?0:x,y:show||reduced?0:y,
    down:!show&&(down||pressed),show,state,reduced
  }
  drawUI(i,f)
  const opacity=i===8||reduced?1:Math.max(0,Math.min(1,(1-p)*11))
  $('chapter-ui').style.setProperty('--copy-alpha',String(opacity))
  score.update(i,p,state)
  if(engine){
    try{if(engine.draw(i,f))pressed=false}catch(error){fallback(error)}
  }
  if(!engine)displayStill(i,p)
  if(!ready){
    ready=true
    loading(false)
    if(!reduced)gsap.from('#title .eyebrow, #title h1 > *',{opacity:0,y:13,stagger:.105,duration:1.05,ease:'power2.out',clearProps:'opacity,transform'})
    window.setTimeout(()=>queue(2),1400)
  }
}
void Promise.all([load(0),document.fonts.ready]).then(()=>{
  previous=lastRender=performance.now()
  requestAnimationFrame(frame)
})
