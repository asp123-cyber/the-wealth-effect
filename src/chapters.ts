import type { State,Frame } from './types'
import { compound } from './finance'
import { tickers, quote, drawdown, headline } from './marketData'

export const names=['The Opening','The Money Storm','The Market Universe','The Supercar Reveal','The Billionaire Vault','The Luxury District','The Power of Compounding','The Market Crash','The Final Ascent']
export const descriptions = [
  'A dollar bill turning in a shaft of light',
  'A storm of falling dollars responding to the wind',
  'A skyline of simulated red and green market candles',
  'A concept car on a rotating studio floor',
  'A steel vault opening to reveal gold, banknotes and diamonds',
  'A flight through a city of glass above the harbor',
  'Gold coins building up as capital compounds',
  'A simulated market decline and a partial recovery',
  'Sunrise above a city in the clouds'
]
export const state: State = {bull:true,ticker:0,paint:0,studio:0,artifact:-1,principal:10000,annual:3000,rate:8,years:30,volatility:35}
export const number = (n:number)=>String(n).padStart(2,'0')
export const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const money = new Intl.NumberFormat('en-US',{maximumFractionDigits:0,style:'currency',currency:'USD'})
const usd = (v:number)=>money.format(v)
const paints = ['Champagne','Obsidian','Rosso','Silver']
const colors = ['#dcb780','#252a32','#cc0917','#d5dee9']
const studios = ['Gold','Ice','Ember']
const objects = ['Gold','Currency','Diamond']
const notes = [
  'A London Good Delivery gold bar contains 350 to 430 fine troy ounces of gold. The quoted spot price is typically per troy ounce.',
  'A standard U.S. currency strap holds 100 notes of one denomination. Ten straps make a bundle of 1,000 notes.',
  'One metric carat weighs 0.2 grams. Cut, color and clarity also influence the price of a diamond.'
]
type Slider='years'|'annual'|'principal'|'rate'|'volatility'
const controls:[Slider,string,number,number,number][]=[
  ['principal','Initial capital',1000,100000,1000],['annual','Annual contribution',0,30000,500],
  ['rate','Annual return',0,20,.5],['years','Duration',1,50,1],['volatility','Volatility',0,100,1]
]
function range([key,label,min,max,step]:typeof controls[number]){
  return `<label class="slider"><span>${label}</span><output for="${key}" id="${key}-value"></output>
    <input type="range" id="${key}" min="${min}" max="${max}" step="${step}" value="${state[key]}"></label>`
}
function choices(key:'bull'|'studio'|'paint'|'artifact',names:string[]){
  return `<div class="${key==='paint'?'swatches':'seg'}" role="group" aria-label="${key==='bull'?'Market direction':key}">${names.map((n,i)=>`<button aria-label="${n}" title="${n}" data-group="${key}" data-id="${i}" ${key==='paint'?'style="--swatch:'+colors[i]+'"':''}>${key==='paint'?'':n}</button>`).join('')}</div>`
}
const ui=$('chapter-ui')
let lastChapter=-1
export function setupChapters(jump:(n:number)=>void){
  names.forEach((name,i)=>{
    const n=number(i+1)
    for(const menu of [false,true]){
      const button=document.createElement('button')
      button.className=menu?'listing':'rail-link'
      button.setAttribute('aria-label',n+' '+name)
      button.innerHTML=menu?`<span>${n}</span>${name}`:`<b></b><span>${n} &nbsp; ${name}</span>`
      button.onclick=()=>jump(i)
      $(menu?'chapter-list':'rail').append(button)
    }
  })
  ui.addEventListener('click',e=>{
    const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-group]')
    if(!b)return
    const idx=Number(b.dataset.id)
    switch(b.dataset.group){
      case 'bull': state.bull=!idx;break
      case 'studio':state.studio=idx;break
      case 'paint':state.paint=idx;break
      case 'artifact':state.artifact=state.artifact===idx?-1:idx;break
    }
    sync()
  })
}
function sync(){
  ui.querySelectorAll<HTMLButtonElement>('button[data-group]').forEach(b=>{
    const k=b.dataset.group as keyof State
    b.setAttribute('aria-pressed',String(Number(b.dataset.id)===(k==='bull'?Number(!state.bull):state[k])))
  })
  if($('fact')){
    $('fact').hidden=state.artifact<0
    if(state.artifact>=0){
      $('fact-name').textContent=objects[state.artifact]
      $('fact-text').textContent=notes[state.artifact]
    }
  }
  if($('ticker'))$<HTMLSelectElement>('ticker').value=String(state.ticker)
}
function enter(index:number) {
  if(lastChapter===4)state.artifact=-1
  lastChapter=index
  $('screen').setAttribute('aria-label',descriptions[index])
  $('stage').classList.toggle('opening',index===0)
  $('scroll').classList.toggle('reverse',index===8)
  $('title').hidden=index!==0
  $('outro').hidden=index!==8
  $('scroll-text').textContent=index===8?'Back to start':'Scroll to explore'
  $('scroll').setAttribute('aria-label',index===8?'Back to start':'Explore next chapter')
  for(const id of ['rail','chapter-list'])Array.from($(id).children).forEach((el,i)=>el.setAttribute('aria-current',String(i===index)))
  const tag=`<div class="eyebrow">Chapter ${number(index+1)}</div>`
  const sceneTitle=`<div class="scene-name">${tag}<h2>${names[index]}</h2></div>`
  const disclaimer='<p class="minor">Simulated market data</p>'
  ui.innerHTML=[
    '',
    sceneTitle+'<div class="hint interactive">Drag to scatter the notes</div>',
    `<div class="readout quote" aria-label="The Market Universe">${disclaimer}
    <h2><select aria-label="Stock symbol" id="ticker">${tickers.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')}</select><span class="film-only" id="stock-symbol"></span></h2>
    <div class="detail" id="stock-name"></div><div class="value" id="price"></div>
    <div class="delta" id="change"></div>${choices('bull',['Bull','Bear'])}</div>`,
    sceneTitle+`<div class="dock interactive"><div class="sub"><p class="minor">Finish</p>${choices('paint',paints)}</div><div class="sub"><p class="minor">Lighting</p>${choices('studio',studios)}</div></div>`,
    sceneTitle+`<div class="readout" hidden id="fact"><button id="uninspect" class="minor">← Back to vault</button><h2 id="fact-name"></h2><p class="detail" id="fact-text"></p></div>
    <div class="dock interactive" hidden id="inspect"><div class="sub"><p class="minor">Inspect</p>${choices('artifact',objects)}</div></div>`,
    sceneTitle,
    `<div class="readout growth" aria-label="The Power of Compounding"><p class="minor" id="future-label"></p><div class="value" id="total"></div><div class="detail" id="invested"></div>
    <div class="inputs interactive">${controls.slice(0,4).map(range).join('')}</div>
    <div id="formula" class="film-only"></div><p class="fine">Hypothetical returns are not guaranteed. Contributions are added at year-end.</p></div>`,
    `<div class="readout crash" aria-label="The Market Crash">${disclaimer}<h2 id="news"></h2>
    <div class="value" id="balance"></div><div class="delta" id="loss"></div>
    <div class="inputs interactive">${range(controls[4])}</div>
    <p class="fine" id="risk"></p></div>`,
    ''
  ][index]
  if($('uninspect'))$('uninspect').onclick=()=>{state.artifact=-1;sync()}
  if($('ticker'))$<HTMLSelectElement>('ticker').onchange=e=>state.ticker=Number((e.target as HTMLSelectElement).value)
  for(const [key] of controls){
    const el=$<HTMLInputElement>(key)
    if(!el)continue
    const change=()=>{
      const v=state[key]=el.valueAsNumber
      const value=key==='rate'||key==='volatility'?v+'%':key==='years'?v+(v===1?' year':' years'):usd(v)
      $(key+'-value').textContent=value
      el.setAttribute('aria-valuetext',value)
      el.style.setProperty('--amount',100*(v-Number(el.min))/(Number(el.max)-Number(el.min))+'%')
    }
    el.oninput=change;change()
  }
  sync()
}
const write=(id:string,txt:string)=>{const el=$(id);if(el&&el.textContent!==txt)el.textContent=txt}
export function drawUI(index:number, f:Frame) {
  const {p,show,state:s}=f
  if(lastChapter!==index)enter(index)
  const title=ui.querySelector<HTMLElement>('.scene-name')
  if(title)title.style.opacity=String(Math.max(0,Math.min(1,(.54-p)*6)))
  if(index===0){
    $('title').style.opacity=String(Math.min(1,Math.max(0,(.61-p)*3.7)))
  } else if(index===2){
    const q=quote(s.ticker,s.bull,p)
    write('stock-symbol',q.symbol)
    write('stock-name',q.name)
    write('price','$'+q.price.toFixed(2))
    write('change',(q.change>=0?'+':'')+q.change.toFixed(2)+'%')
    $('change').classList.toggle('up',q.change>=0)
    if($<HTMLSelectElement>('ticker').selectedIndex!==s.ticker)sync()
  }else if(index===4){
    $('inspect').hidden=p<.66
    write('scroll-text',p<.66?'Scroll to unlock':'Scroll to explore')
    $('scroll').setAttribute('aria-label',p<.66?'Unlock the vault':'Explore next chapter')
    if(s.artifact!==-1&&p<.65)s.artifact=-1
    if($('fact').hidden!==(s.artifact<0)||$('fact-name').textContent!==objects[s.artifact]&&s.artifact>=0)sync()
  }else if(index===6){
    const years=show?Math.max(0,Math.ceil(s.years*Math.min(1,p/.32))):s.years
    write('future-label','Value after '+years+(years===1?' year':' years'))
    write('total',usd(compound(s,years)))
    write('invested',usd(s.principal+s.annual*years)+' contributed')
    write('formula',usd(s.principal)+' to start, '+usd(s.annual)+' annually at '+s.rate+'%')
  }else if(index===7){
    const shock=drawdown(p,s.volatility)
    write('news',headline(p,s.volatility))
    write('balance',usd(compound(s)*(1+shock/100)))
    write('loss',shock.toFixed(2)+'%')
    write('risk','Starting value '+usd(compound(s))+'. Market losses can put your capital at risk.')
  }else if(index===8){
    $('outro').style.opacity=String(Math.min(1,Math.max(0,(p-.54)*5)))
  }
}
