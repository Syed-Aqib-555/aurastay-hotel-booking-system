export async function api(path,options = {}) {
  const response = await fetch(`/api${path}`,{ credentials: 'same-origin',...options,headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}),...options.headers },body: options.body ? JSON.stringify(options.body) : undefined });
  const data = await response.json().catch(()=>({ message: 'Unable to contact AuraStay. Please try again.' }));
  if (!response.ok) throw new Error(data.message || 'Request failed.');
  return data;
}
export const money = value => new Intl.NumberFormat('en-US',{ maximumFractionDigits: 0 }).format(value || 0);
export const date = (value,year = false) => new Intl.DateTimeFormat('en-US',{ month: 'short',day: '2-digit',...(year ? { year: 'numeric' } : {}),timeZone: 'Asia/Karachi' }).format(new Date(value.length === 10 ? `${value}T00:00:00+05:00` : value));
export function defaults() { const today = new Intl.DateTimeFormat('en-CA',{ timeZone: 'Asia/Karachi' }).format(new Date());const day = n => new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);return { city: '',keyword: '',guests: 2,checkIn: day(1),checkOut: day(2),type: '',maxPrice: '' }; }
export const roomTypes = ['Standard','Deluxe','Suite','Family','Penthouse'];
export const bookingStatuses = ['Pending','Confirmed','CheckedIn','Completed','Cancelled'];
