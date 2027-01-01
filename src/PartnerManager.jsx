import React, { useState } from 'react';

export default function PartnerManager({ supabase, partners = [], onRefresh }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const call = async (payload) => {
    setBusy(true); setError(''); setMessage('');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('انتهت الجلسة. سجل الدخول مجدداً.');
      let result;
      if (payload.action === 'set_active') {
        const { error: rpcError } = await supabase.rpc('set_partner_active', {
          p_partner_id: payload.partner_id,
          p_active: payload.active
        });
        if (rpcError) throw rpcError;
        result = { success: true, message: payload.active ? 'تم تفعيل حساب الشريك.' : 'تم تعطيل حساب الشريك.' };
      } else {
        const response = await fetch('/api/manage-partner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload)
        });
        result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.message || 'تعذرت العملية.');
      }
      setMessage(result.message || 'تمت العملية بنجاح.');
      if (payload.action === 'create') { setForm({ full_name: '', email: '', password: '' }); setOpen(false); }
      await onRefresh?.();
    } catch (e) { setError(e.message || 'حدث خطأ غير متوقع.'); }
    finally { setBusy(false); }
  };

  return <section className="vyron-admin-section">
    <div className="vyron-admin-toolbar"><h3>إدارة حسابات الشركاء</h3><button className="vyron-admin-btn" type="button" onClick={() => setOpen(v=>!v)}>إضافة حساب شريك</button></div>
    <p style={{color:'#aaa',fontSize:13}}>إنشاء الحساب يتم من الخادم، ولا يظهر مفتاح الإدارة السري داخل المتصفح.</p>
    {error && <div className="vyron-error">{error}</div>}
    {message && <div className="vyron-success">{message}</div>}
    {open && <form className="vyron-form" onSubmit={e=>{e.preventDefault(); if(form.password.length<8)return setError('كلمة المرور يجب ألا تقل عن 8 أحرف.'); call({action:'create',...form});}}>
      <label>اسم الشريك<input required value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>
      <label>البريد الإلكتروني<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
      <label>كلمة مرور مؤقتة<input required type="password" minLength="8" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>
      <div className="vyron-form-actions"><button className="vyron-admin-btn" disabled={busy}>{busy?'جارٍ الإنشاء...':'إنشاء الحساب'}</button><button type="button" className="vyron-secondary-btn" onClick={()=>setOpen(false)}>إلغاء</button></div>
    </form>}
    <div className="vyron-admin-table-wrap"><table className="vyron-admin-table"><thead><tr><th>اسم الشريك</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>
      {partners.filter(p=>p.role==='partner').map(p=><tr key={p.id}><td>{p.full_name || 'بدون اسم'}</td><td>{p.active?'مفعّل':'معطّل'}</td><td><button className={`vyron-small-action ${p.active?'danger':'gold'}`} disabled={busy} type="button" onClick={()=>{if(window.confirm(`تأكيد ${p.active?'تعطيل':'تفعيل'} حساب ${p.full_name||'الشريك'}؟`))call({action:'set_active',partner_id:p.id,active:!p.active});}}>{p.active?'تعطيل':'تفعيل'}</button></td></tr>)}
      {!partners.some(p=>p.role==='partner') && <tr><td colSpan="3">لا توجد حسابات شركاء.</td></tr>}
    </tbody></table></div>
  </section>;
}
