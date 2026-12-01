import { createContext,useContext,useEffect,useState } from 'react';
import { api } from '../lib/api';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user,setUser] = useState(null);const [loading,setLoading] = useState(true);const [error,setError] = useState('');
  useEffect(()=>{ api('/auth/me').then(r=>setUser(r.user)).catch(e=>setError(e.message)).finally(()=>setLoading(false)); },[]);
  async function login(input) { const result = await api('/auth/login',{ method: 'POST',body: input });setUser(result.user);return result; }
  async function register(input) { const result = await api('/auth/register',{ method: 'POST',body: input });setUser(result.user);return result; }
  async function logout() { await api('/auth/logout',{ method: 'POST',body: {} });setUser(null); }
  return <AuthContext.Provider value={{ user,setUser,loading,error,login,register,logout,isAdmin: user?.role === 'Admin' }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
