import { useEffect,useRef,useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Message } from '../components/Common';
export default function Logout() {
  const { logout } = useAuth(),navigate = useNavigate();const started = useRef(false),[error,setError] = useState('');
  useEffect(()=>{ if(started.current)return;started.current=true;logout().then(()=>navigate('/',{ replace: true })).catch(e=>setError(e.message)); },[logout,navigate]);
  return error ? <Message message={error} kind="danger"/> : <p role="status">Logging out…</p>;
}
