import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useLoad';
import { Field,Message,useAction } from '../components/Common';
export default function Auth({ mode = 'guest' }) {
  const admin = mode === 'admin',registering = mode === 'register';const navigate = useNavigate();const auth = useAuth(),action = useAction();
  useTitle(`${admin ? 'Admin Login' : registering ? 'Register' : 'Login'} | AuraStay`);
  const [input,setInput] = useState({ fullName: '',email: admin ? 'admin@aurastay.com' : '',phone: '',password: admin ? 'admin123' : '',confirmPassword: '' });
  const change = key=>value=>setInput(s=>({ ...s,[key]: value }));
  async function submit(e) { e.preventDefault();if(registering && input.password !== input.confirmPassword){e.currentTarget.elements.confirmPassword.setCustomValidity('Passwords do not match.');e.currentTarget.reportValidity();return;}const result = await action.run(()=>registering ? auth.register(input) : auth.login({ ...input,role: admin ? 'Admin' : 'Guest' }));if(result)navigate(admin ? '/admin' : '/rooms'); }
  return <section className={`auth-shell${admin ? ' admin-auth' : ''}`}><div className="auth-copy"><span className="eyebrow">{admin ? 'Administration' : registering ? 'Guest Profile' : 'Guest Access'}</span><h1>{admin ? 'Control room inventory and revenue' : registering ? 'Create a refined booking account' : 'Book your next stay in seconds'}</h1><p>{admin ? 'Separate admin access for staff to monitor bookings, guests, stay dates, payments, profit, and room operations.' : registering ? 'Register once, then manage hotel bookings, card payments, cancellations, and reviews from a single dashboard.' : 'Guest login is reserved for customers who want to book one room, pay securely, manage reservations, and review hotels.'}</p>{!registering && <div className="auth-feature-list">{(admin ? ['Booking ledger','Revenue'] : ['Curated hotels','Secure payments','Personal dashboard']).map(x=><span key={x}>{x}</span>)}</div>}</div>
  <div className="auth-panel"><div className="auth-form-header"><span>{admin ? 'Staff Portal' : registering ? 'Register' : 'Guest Portal'}</span><h2>{admin ? 'Administration sign in' : registering ? 'New guest account' : 'Customer sign in'}</h2><p>{admin ? 'Only administrator accounts can enter this dashboard.' : registering ? 'Enter clean, real-looking details for a professional demo flow.' : 'Login with your registered customer account. New customers should register first.'}</p></div>
  {admin && <div className="demo-login-row"><button className="btn btn-soft" type="button" onClick={()=>setInput(s=>({ ...s,email: 'admin@aurastay.com',password: 'admin123' }))}>Admin Demo</button><button className="btn btn-soft" type="button" onClick={()=>navigate('/login')}>Guest Portal</button></div>}
  <form onSubmit={submit}>
    {registering && <Field label="Full Name" required maxLength="80" value={input.fullName} onChange={change('fullName')}/>}
    <Field label={admin ? 'Admin Email' : 'Email'} type="email" autoComplete="email" required maxLength="120" placeholder={admin ? 'admin@aurastay.com' : registering ? undefined : 'customer@email.com'} value={input.email} onChange={change('email')}/>
    {registering && <Field label="Phone" type="tel" required maxLength="25" value={input.phone} onChange={change('phone')}/>}
    <Field label="Password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength="6" maxLength="128" required value={input.password} onChange={change('password')}/>
    {registering && <Field label="Confirm Password" name="confirmPassword" type="password" autoComplete="new-password" required value={input.confirmPassword} onChange={value=>{change('confirmPassword')(value);}} onInput={e=>e.target.setCustomValidity('')}/>}
    <Message message={action.message} kind={action.kind}/><button className="btn btn-brand w-100" disabled={action.busy}>{admin ? 'Enter Admin Dashboard' : registering ? 'Create Account' : 'Login'}</button>
    {!admin && <><button className="btn btn-soft w-100 mt-2" type="button" onClick={()=>navigate(registering ? '/login' : '/register')}>{registering ? 'Already have an account?' : 'Create Account'}</button>{!registering && <button className="btn btn-soft w-100 mt-2" type="button" onClick={()=>navigate('/admin-login')}>Administration Login</button>}</>}
  </form>{admin && <div className="auth-note"><strong>Admin demo</strong><span>admin@aurastay.com / admin123</span></div>}</div></section>;
}
