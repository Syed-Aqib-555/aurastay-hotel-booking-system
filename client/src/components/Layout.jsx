import { useState } from 'react';
import { Link,NavLink,Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
export default function Layout() {
  const { user,error } = useAuth();const [open,setOpen] = useState(false);
  return <div className="app-shell"><header className="site-header"><div className="top-nav-wrap">
    <Link className="brand-mark" to="/"><img src="/l.png" alt="AuraStay Logo" className="brand-logo"/><strong>AuraStay</strong></Link>
    <input type="checkbox" id="nav-toggle" title="Navigation menu" className="navbar-toggler" checked={open} onChange={e=>setOpen(e.target.checked)}/><label className="nav-toggle-label" htmlFor="nav-toggle">Menu</label>
    <nav className="nav-menu" onClick={()=>setOpen(false)} aria-label="Main navigation">{[['/','Overview'],['/rooms','Rooms'],['/bookings','Bookings'],['/account','Account'],['/admin','Admin']].map(([to,label])=><NavLink key={to} className="nav-link" to={to} end={to === '/'}><span>{label}</span></NavLink>)}</nav>
    <div className="nav-actions" onClick={()=>setOpen(false)}>{user ? <><span className="session-pill">{user.fullName}</span><Link className="btn btn-sm btn-soft" to="/logout">Logout</Link></> : <><Link className="btn btn-sm btn-soft" to="/admin-login">Admin Login</Link><Link className="btn btn-sm btn-brand" to="/login">Guest Login</Link><Link className="btn btn-sm btn-outline-brand" to="/register">Register</Link></>}</div>
  </div></header><main className="main-surface"><article className="content">{error && <div className="alert-danger" role="alert">{error}</div>}<Outlet/></article></main></div>;
}
