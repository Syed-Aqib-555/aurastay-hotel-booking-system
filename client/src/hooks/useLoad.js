import { useEffect,useState } from 'react';
import { api } from '../lib/api';
export function useLoad(path) {
  const [data,setData] = useState(null);const [error,setError] = useState('');const [revision,setRevision] = useState(0);
  useEffect(()=>{ let active = true;setData(null);setError('');if (!path) return;
    api(path).then(result=>{if(active)setData(result);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[path,revision]);
  return { data,error,reload: ()=>setRevision(n=>n+1) };
}
export function useTitle(title) { useEffect(()=>{ document.title = title; },[title]); }
