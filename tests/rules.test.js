import test from 'node:test';
import assert from 'node:assert/strict';
import { dates,today,finalPrice,nights,paymentInput,integer } from '../server/services/validation.js';
const day = n=>new Date(Date.parse(today())+n*86400000).toISOString().slice(0,10);
test('date validation rejects past, reversed and impossible calendar dates',()=>{
  assert.throws(()=>dates(day(-1),day(1)),/past/);assert.throws(()=>dates(day(1),day(1)),/after/);assert.throws(()=>dates('2027-02-30','2027-03-04'),/valid/);assert.deepEqual(dates(day(1),day(2)),{ checkIn: day(1),checkOut: day(2) });
});
test('pricing preserves Blazor discounts and number of nights',()=>{assert.equal(finalPrice({ pricePerNight: 24500,discountPercent: 10 }),22050);assert.equal(nights('2027-01-01','2027-01-04'),3);assert.throws(()=>integer(1.5,'Guests',1,12));});
test('card validation requires valid expiry CVV and billing address',()=>{
  const card={ method: 'Card',payerName: 'QA Guest',cardHolderName: 'QA Guest',cardNumber: '4111 1111 1111 1111',expiry: '12/99',cvv: '123',billingAddress: 'QA street' };
  assert.equal(paymentInput(card).lastFour,'1111');assert.throws(()=>paymentInput({ ...card,expiry: '01/20' }),/Expiry/);assert.throws(()=>paymentInput({ ...card,cvv: 'x12' }),/CVV/);assert.throws(()=>paymentInput({ ...card,cardNumber: '12' }),/number/);assert.throws(()=>paymentInput({ ...card,billingAddress: '' }),/Billing/);assert.equal(paymentInput({ method: 'Cash',payerName: 'Guest' }).method,'Cash');
});
