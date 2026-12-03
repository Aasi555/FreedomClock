import test from 'node:test';import assert from 'node:assert/strict';import {daysToFreedom,defaults,summarize,validateSettings} from './clock.js';
test('no SIP doubles at 10%',()=>assert.equal(daysToFreedom(5000000,defaults),Math.ceil(365*Math.log(2)/Math.log(1.1))));
test('target met',()=>assert.equal(daysToFreedom(10000000,defaults),0));
test('no return or contribution',()=>assert.equal(daysToFreedom(0,{...defaults,annualReturn:0}),null));
test('zero return monthly payments',()=>assert.equal(daysToFreedom(0,{target:12000,annualReturn:0,monthlySip:1000}),365));
test('SIP reduces countdown',()=>assert.ok(daysToFreedom(5000000,{...defaults,monthlySip:25000})<daysToFreedom(5000000,defaults)));
test('portfolio and comparison',()=>{let d=summarize([{tradingsymbol:'X',quantity:5,t1_quantity:5,last_price:100,close_price:90}],defaults,'demo');assert.equal(d.portfolioValue,1000);assert.ok(d.daysCloser>0);});
test('invalid setting rejected',()=>assert.throws(()=>validateSettings({...defaults,annualReturn:-1})));
