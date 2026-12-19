import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compound} from '../src/finance.ts'
import {drawdown, headline, quote, tickers} from '../src/marketData.ts'

test('principal and end-of-year deposits earn only their applicable years of interest', ()=>{
  const example={principal:1000, annual:100, rate:10, years:2}
  assert.equal(compound(example,0),1000)
  assert.equal(compound(example,1),1200)
  assert.equal(compound(example),1420)
  assert.equal(compound({...example,rate:0}),1200)
})
test('analytic result agrees with a yearly ledger across all slider limits',()=>{
  for(const principal of [1000,10000,100000]){
    for(const annual of [0,3000,30000]){
      for(let rate=0;rate<=20;rate+=.5){
        let balance=principal
        for(let years=1;years<=50;years++){
          balance=balance*(1+rate/100)+annual
          const value=compound({principal,annual,rate,years})
          assert.ok(Math.abs(value-balance)<.0001)
        }
      }
    }
  }
})
test('quoted prices, directions and percentage changes agree for every simulated company',()=>{
  for(const [i,symbol] of tickers.entries()){
    for(const bull of [true,false]){
      for(let k=0;k<=100;k++){
        const q=quote(i,bull,k/100)
        assert.equal(q.symbol,symbol)
        assert.equal(q.change>0,bull)
        assert.ok(q.price>0)
        assert.deepEqual(q,quote(i,bull,k/100))
      }
    }
  }
})
test('shock is proportional to intensity, begins at the invested value, and never exceeds the portfolio',()=>{
  assert.equal(drawdown(0,100),0)
  assert.equal(drawdown(36/48,100),-80)
  assert.equal(headline(.75,0),'No price movement')
  const base=compound({principal:10000,annual:3000,rate:8,years:30})
  for(let i=0;i<=108;i++){
    const p=i/108
    const stressed=drawdown(p,100)
    assert.ok(stressed>=-80&&stressed<=0)
    assert.equal(stressed*.5,drawdown(p,50))
    assert.equal(base*(1+drawdown(p,0)/100),base)
  }
})
