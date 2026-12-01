import { useLoad } from '../hooks/useLoad';
import { api } from '../lib/api';
import { Message,Loading,useAction } from './Common';
export default function ReviewManager() {
  const rows = useLoad('/admin/reviews'),action = useAction();
  async function moderate(review,remove = false) { const result = await action.run(()=>api(`/admin/reviews/${review.id}`,{ method: remove ? 'DELETE' : 'PATCH',body: remove ? {} : { isApproved: !review.isApproved } }));if(result)rows.reload(); }
  return <section className="management-panel mt-3"><Message message={action.message} kind={action.kind}/>{!rows.data ? <Loading error={rows.error}/> : rows.data.map(r=><article className="performance-row" key={r.id}><div><strong>{r.reviewerName} - {r.rating}/5</strong><span>{r.hotel?.name}</span><p>{r.comment}</p><span>{r.isApproved ? 'Approved' : 'Hidden'}</span></div><div className="toolbar-actions"><button className="btn btn-soft" disabled={action.busy} onClick={()=>moderate(r)}>{r.isApproved ? 'Hide' : 'Approve'}</button><button className="btn btn-soft danger" disabled={action.busy} onClick={()=>moderate(r,true)}>Delete</button></div></article>)}</section>;
}
