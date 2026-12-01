import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLoad,useTitle } from '../hooks/useLoad';
import { defaults } from '../lib/api';
import { Field,Metrics,Chips,Loading } from '../components/Common';
export default function Home() {
  useTitle('AuraStay Hotel Booking');const navigate = useNavigate();const [search,setSearch] = useState(defaults);const update = key=>value=>setSearch(s=>({ ...s,[key]: value }));
  const hotels = useLoad('/hotels'),reviews = useLoad('/reviews?count=4'),metrics = useLoad('/overview');
  return <><section className="hero-section"><div className="hero-copy"><h1>AuraStay Hotel Booking</h1><p>Book premium stays across Lahore, Karachi, Islamabad, and Hunza with live availability, payments, reviews, and admin analytics.</p><div className="hero-actions"><button className="btn btn-brand" onClick={()=>navigate('/rooms')}>Explore Rooms</button><button className="btn btn-soft" onClick={()=>navigate('/admin')}>View Admin Demo</button></div></div>
    <div className="booking-panel"><div className="panel-header"><span>Quick Search</span><strong>Find your stay</strong></div><form onSubmit={e=>{e.preventDefault();navigate('/rooms');}}><div className="form-grid two"><Field label="City" value={search.city} onChange={update('city')} placeholder="Lahore"/><Field label="Guests" type="number" min="1" max="12" required value={search.guests} onChange={update('guests')}/><Field label="Check-in" type="date" required value={search.checkIn} onChange={update('checkIn')}/><Field label="Check-out" type="date" min={search.checkIn} required value={search.checkOut} onChange={update('checkOut')}/></div><button className="btn btn-brand w-100 mt-3" type="submit">Search Availability</button></form></div>
  </section>
  {metrics.data ? <Metrics items={[[metrics.data.totalHotels,'Partner Hotels'],[metrics.data.totalRooms,'Room Units'],[metrics.data.activeBookings,'Active Bookings'],[metrics.data.averageRating.toFixed(1),'Guest Rating']]}/> : <Loading error={metrics.error}/>}
  <section className="section-heading"><h2>Hotels</h2></section><div className="hotel-grid">{hotels.data?.map(h=><article className="hotel-card" key={h.id}><img src={h.imageUrl} alt={h.name}/><div className="hotel-card-body"><div className="card-meta"><span>{h.city}</span><span>{h.starRating} star</span></div><h3>{h.name}</h3><p>{h.description}</p><Chips items={h.amenityList.slice(0,3)}/><button className="btn btn-outline-brand w-100" onClick={()=>navigate('/rooms')}>Check Rooms</button></div></article>)}</div>{!hotels.data && <Loading error={hotels.error}/>}
  <section className="section-heading mt-5"><h2>Recent reviews</h2></section><div className="review-grid">{reviews.data?.map(r=><article className="review-card" key={r.id}><div className="rating-pill">{r.rating}/5</div><p>{r.comment}</p><strong>{r.reviewerName}</strong><span>{r.hotel?.name}</span></article>)}</div>{!reviews.data && <Loading error={reviews.error}/>}</>;
}
