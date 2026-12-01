export class ApiError extends Error { constructor(status,message) { super(message); this.status = status; } }
export function ensure(condition,message,status = 400) { if (!condition) throw new ApiError(status,message); }
export function text(value,label,max,required = true) { ensure(typeof value === 'string',`${label} is required.`); const clean = value.trim(); ensure((!required || clean.length) && clean.length <= max,`${label} must be ${required ? '1' : '0'} to ${max} characters.`); return clean; }
export function email(value) { const clean = text(value,'Email',120).toLowerCase(); ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean),'Enter a valid email address.'); return clean; }
export function phone(value) { const clean = text(value,'Phone',25); ensure(/^\+?[\d ()\-.]{6,25}$/.test(clean),'Enter a valid phone number.'); return clean; }
export function integer(value,label,min,max) { const n = Number(value); ensure(Number.isInteger(n) && n >= min && n <= max,`${label} must be between ${min} and ${max}.`); return n; }
export function today() { return new Intl.DateTimeFormat('en-CA',{ timeZone: 'Asia/Karachi',year: 'numeric',month: '2-digit',day: '2-digit' }).format(new Date()); }
function validDate(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value; }
export function dates(checkIn,checkOut) { ensure(validDate(checkIn) && validDate(checkOut),'Enter valid check-in and check-out dates.'); ensure(checkIn >= today(),'Check-in date cannot be in the past.'); ensure(checkOut > checkIn,'Check-out date must be after check-in.'); return { checkIn,checkOut }; }
export const nights = (a,b) => Math.max(1,Math.round((Date.parse(b)-Date.parse(a))/86400000));
export const finalPrice = room => Math.round(room.pricePerNight * (100-room.discountPercent))/100;
export function paymentInput(input) {
  const method = input.method;
  ensure(['Cash','Card','BankTransfer'].includes(method),'Choose a valid payment method.');
  const payerName = text(input.payerName,'Payer Name',80);
  let lastFour;
  if (method === 'Card') {
    text(input.cardHolderName,'Card holder name',80);
    const digits = String(input.cardNumber || '').replace(/\D/g,'');
    ensure(digits.length >= 13 && digits.length <= 19,'Enter a valid card number.');
    const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(input.expiry || '');
    ensure(match && `20${match[2]}-${match[1]}` >= today().slice(0,7),'Expiry must be valid and in MM/YY format.');
    ensure(/^\d{3,4}$/.test(input.cvv || ''),'CVV must be 3 or 4 digits.');
    text(input.billingAddress,'Billing address',120); lastFour = digits.slice(-4);
  }
  return { method,payerName,lastFour };
}
