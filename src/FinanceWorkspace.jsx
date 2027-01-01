import React, { useCallback, useEffect, useMemo, useState } from 'react';

const money = (v) => `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ل.س`;
const today = () => new Date().toISOString().slice(0, 10);
const key = () => crypto.randomUUID();

export default function FinanceWorkspace({ supabase, staffProfiles = [] }) {
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [data, setData] = useState({ rounds: [], entries: [], expenses: [], distributions: [], shares: [], cash: [] });
  const partners = useMemo(() => staffProfiles.filter((p) => p.active && ['owner', 'partner'].includes(p.role)), [staffProfiles]);
  const [round, setRound] = useState({ title: '', amount: '', date: today(), notes: '' });
  const [contribution, setContribution] = useState({ roundId: '', partnerId: '', amount: '', notes: '' });
  const [expense, setExpense] = useState({ title: '', category: 'تشغيل', amount: '', date: today(), source: 'store_cash', partnerId: '', notes: '' });
  const [distribution, setDistribution] = useState({ amount: '', date: today(), notes: '' });

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const requests = await Promise.all([
      supabase.from('capital_rounds').select('*').order('created_at', { ascending: false }),
      supabase.from('partner_account_entries').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('general_expenses').select('*').order('expense_date', { ascending: false }),
      supabase.from('profit_distributions').select('*').order('distribution_date', { ascending: false }),
      supabase.from('distribution_shares').select('*'),
      supabase.from('cash_transactions').select('*').order('created_at', { ascending: false }).limit(500)
    ]);
    const names = ['جولات رأس المال', 'حسابات الشركاء', 'المصاريف', 'التوزيعات', 'حصص التوزيع', 'حركة الصندوق'];
    const failed = requests.findIndex((r) => r.error);
    if (failed >= 0) setError(`تعذر تحميل ${names[failed]}: ${requests[failed].error.message}`);
    else setData({ rounds: requests[0].data || [], entries: requests[1].data || [], expenses: requests[2].data || [], distributions: requests[3].data || [], shares: requests[4].data || [], cash: requests[5].data || [] });
    setLoading(false);
  }, [supabase]);

  useEffect(() => { load(); }, [load]);

  const run = async (label, promise, reset) => {
    setSaving(true); setError(''); setMessage('');
    try {
      const { error: rpcError } = await promise;
      if (rpcError) throw rpcError;
      reset?.();
      setMessage(`تم تسجيل ${label} في قاعدة البيانات.`);
      await load();
    } catch (e) {
      setError(e?.message || `تعذر تسجيل ${label}.`);
    } finally { setSaving(false); }
  };

  const createRound = (e) => {
    e.preventDefault();
    const amount = Number(round.amount);
    if (!round.title.trim() || !Number.isFinite(amount) || amount <= 0) return setError('أدخل عنوان الجولة ومبلغاً صحيحاً.');
    return run('جولة رأس المال', supabase.rpc('create_capital_round', {
      p_title: round.title.trim(), p_total_amount_syp: amount, p_round_date: round.date,
      p_notes: round.notes.trim() || null, p_request_key: key()
    }), () => setRound({ title: '', amount: '', date: today(), notes: '' }));
  };

  const payCapital = (e) => {
    e.preventDefault();
    const amount = Number(contribution.amount);
    if (!contribution.roundId || !contribution.partnerId || !Number.isFinite(amount) || amount <= 0) return setError('اختر الجولة والشريك وأدخل مبلغاً صحيحاً.');
    return run('مساهمة رأس المال', supabase.rpc('record_capital_contribution', {
      p_capital_round_id: contribution.roundId, p_partner_id: contribution.partnerId,
      p_amount_syp: amount, p_request_key: key(), p_notes: contribution.notes.trim() || null
    }), () => setContribution({ roundId: '', partnerId: '', amount: '', notes: '' }));
  };

  const createExpense = (e) => {
    e.preventDefault();
    const amount = Number(expense.amount);
    if (!expense.title.trim() || !Number.isFinite(amount) || amount <= 0) return setError('أدخل عنوان المصروف ومبلغاً صحيحاً.');
    if (expense.source === 'partner_personal' && !expense.partnerId) return setError('اختر الشريك الذي دفع المصروف.');
    return run('المصروف', supabase.rpc('create_general_expense', {
      p_title: expense.title.trim(), p_category: expense.category, p_amount_usd: amount,
      p_expense_date: expense.date, p_notes: expense.notes.trim(),
      p_payment_source: expense.source, p_paid_by_partner_id: expense.source === 'partner_personal' ? expense.partnerId : null
    }), () => setExpense({ title: '', category: 'تشغيل', amount: '', date: today(), source: 'store_cash', partnerId: '', notes: '' }));
  };

  const createDistribution = (e) => {
    e.preventDefault();
    const amount = Number(distribution.amount);
    if (!Number.isFinite(amount) || amount <= 0) return setError('أدخل مبلغ توزيع صحيحاً.');
    return run('قرار توزيع الأرباح', supabase.rpc('create_profit_distribution', {
      p_total_amount_syp: amount, p_distribution_date: distribution.date,
      p_notes: distribution.notes.trim(), p_request_key: key()
    }), () => setDistribution({ amount: '', date: today(), notes: '' }));
  };

  const payDue = (entry) => {
    if (!window.confirm(`تأكيد صرف ${money(entry.amount_syp)} لهذا الشريك؟`)) return;
    return run('صرف حصة الشريك', supabase.rpc('pay_partner_distribution', {
      p_due_entry_id: entry.id, p_request_key: key(), p_notes: 'صرف من لوحة المالية'
    }));
  };

  const partnerName = (id) => staffProfiles.find((p) => p.id === id)?.full_name || 'شريك غير معروف';
  const dueEntries = data.entries.filter((x) => x.entry_type === 'distribution_due');
  const paidByDue = (entry) => data.entries.filter((x) => x.entry_type === 'distribution_paid' && x.distribution_id === entry.distribution_id && x.partner_id === entry.partner_id && !data.entries.some((r) => r.reversal_of_id === x.id)).reduce((s, x) => s + Number(x.amount_syp || 0), 0);

  return <section className="vyron-admin-section">
    <div className="vyron-admin-toolbar"><h3>الإدارة المالية — بيانات قاعدة البيانات</h3><button className="vyron-secondary-btn" type="button" onClick={load} disabled={loading}>تحديث البيانات</button></div>
    <p style={{ color: '#aaa', fontSize: 13 }}>المبالغ بالليرة السورية. التسجيل يتم عبر دوال قاعدة البيانات وصلاحية المالك.</p>
    {error && <div className="vyron-error">{error}</div>}
    {message && <div className="vyron-success">{message}</div>}
    <div className="vyron-tabs" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
      {['overview','capital','expenses','distributions','cash'].map((v) => <button type="button" key={v} className={`vyron-tab ${tab === v ? 'active' : ''}`} onClick={() => setTab(v)}>{({overview:'ملخص',capital:'رأس المال',expenses:'المصاريف',distributions:'توزيع الأرباح',cash:'حركة الصندوق'})[v]}</button>)}
    </div>
    {loading ? <div className="vyron-empty-admin">جارٍ تحميل البيانات المالية...</div> : <>
      {tab === 'overview' && <div className="vyron-admin-grid">
        <div className="vyron-stat-card"><span>جولات رأس المال</span><strong>{data.rounds.length}</strong></div>
        <div className="vyron-stat-card"><span>المصاريف المسجلة</span><strong>{data.expenses.filter(x=>!x.deleted_at).length}</strong></div>
        <div className="vyron-stat-card"><span>قرارات التوزيع</span><strong>{data.distributions.length}</strong></div>
        <div className="vyron-stat-card"><span>حركات الصندوق</span><strong>{data.cash.length}</strong></div>
      </div>}
      {tab === 'capital' && <>
        <form className="vyron-form" onSubmit={createRound}>
          <h4>إنشاء جولة رأس مال</h4>
          <label>عنوان الجولة<input required value={round.title} onChange={e=>setRound({...round,title:e.target.value})}/></label>
          <label>الإجمالي بالليرة السورية<input required type="number" min="0.01" step="0.01" value={round.amount} onChange={e=>setRound({...round,amount:e.target.value})}/></label>
          <label>التاريخ<input type="date" value={round.date} onChange={e=>setRound({...round,date:e.target.value})}/></label>
          <label>ملاحظات<input value={round.notes} onChange={e=>setRound({...round,notes:e.target.value})}/></label>
          <button className="vyron-admin-btn" disabled={saving}>إنشاء الجولة</button>
        </form>
        <form className="vyron-form" onSubmit={payCapital}>
          <h4>تسجيل مساهمة شريك</h4>
          <label>الجولة<select required value={contribution.roundId} onChange={e=>setContribution({...contribution,roundId:e.target.value})}><option value="">اختر الجولة</option>{data.rounds.map(x=><option key={x.id} value={x.id}>{x.title} — {money(x.total_amount_syp)}</option>)}</select></label>
          <label>الشريك<select required value={contribution.partnerId} onChange={e=>setContribution({...contribution,partnerId:e.target.value})}><option value="">اختر الشريك</option>{partners.map(x=><option key={x.id} value={x.id}>{x.full_name || x.role}</option>)}</select></label>
          <label>المبلغ المدفوع<input required type="number" min="0.01" step="0.01" value={contribution.amount} onChange={e=>setContribution({...contribution,amount:e.target.value})}/></label>
          <label>ملاحظات<input value={contribution.notes} onChange={e=>setContribution({...contribution,notes:e.target.value})}/></label>
          <button className="vyron-admin-btn" disabled={saving}>تسجيل المساهمة</button>
        </form>
        <div className="vyron-admin-table-wrap"><table className="vyron-admin-table"><thead><tr><th>الجولة</th><th>الإجمالي</th><th>التاريخ</th></tr></thead><tbody>{data.rounds.map(x=><tr key={x.id}><td>{x.title}</td><td>{money(x.total_amount_syp)}</td><td>{x.round_date}</td></tr>)}</tbody></table></div>
      </>}
      {tab === 'expenses' && <>
        <form className="vyron-form" onSubmit={createExpense}>
          <h4>تسجيل مصروف</h4>
          <label>عنوان المصروف<input required value={expense.title} onChange={e=>setExpense({...expense,title:e.target.value})}/></label>
          <label>التصنيف<input required value={expense.category} onChange={e=>setExpense({...expense,category:e.target.value})}/></label>
          <label>المبلغ بالليرة السورية<input required type="number" min="0.01" step="0.01" value={expense.amount} onChange={e=>setExpense({...expense,amount:e.target.value})}/></label>
          <label>تاريخ المصروف<input type="date" value={expense.date} onChange={e=>setExpense({...expense,date:e.target.value})}/></label>
          <label>مصدر الدفع<select value={expense.source} onChange={e=>setExpense({...expense,source:e.target.value})}><option value="store_cash">صندوق المتجر</option><option value="partner_personal">دفعه شريك من ماله</option></select></label>
          {expense.source === 'partner_personal' && <label>الشريك الذي دفع<select required value={expense.partnerId} onChange={e=>setExpense({...expense,partnerId:e.target.value})}><option value="">اختر الشريك</option>{partners.filter(x=>x.role==='partner').map(x=><option key={x.id} value={x.id}>{x.full_name || 'شريك'}</option>)}</select></label>}
          <label>ملاحظات<input value={expense.notes} onChange={e=>setExpense({...expense,notes:e.target.value})}/></label>
          <button className="vyron-admin-btn" disabled={saving}>تسجيل المصروف</button>
        </form>
        <div className="vyron-admin-table-wrap"><table className="vyron-admin-table"><thead><tr><th>التاريخ</th><th>العنوان</th><th>التصنيف</th><th>المبلغ</th><th>مصدر الدفع</th></tr></thead><tbody>{data.expenses.map(x=><tr key={x.id}><td>{x.expense_date}</td><td>{x.title}</td><td>{x.category}</td><td>{money(x.amount_syp)}</td><td>{x.payment_source === 'partner_personal' ? partnerName(x.paid_by_partner_id) : 'صندوق المتجر'}</td></tr>)}</tbody></table></div>
      </>}
      {tab === 'distributions' && <>
        <form className="vyron-form" onSubmit={createDistribution}>
          <h4>إنشاء قرار توزيع أرباح</h4>
          <label>إجمالي التوزيع بالليرة السورية<input required type="number" min="0.01" step="0.01" value={distribution.amount} onChange={e=>setDistribution({...distribution,amount:e.target.value})}/></label>
          <label>تاريخ التوزيع<input type="date" value={distribution.date} onChange={e=>setDistribution({...distribution,date:e.target.value})}/></label>
          <label>ملاحظات<input value={distribution.notes} onChange={e=>setDistribution({...distribution,notes:e.target.value})}/></label>
          <button className="vyron-admin-btn" disabled={saving}>تسجيل قرار التوزيع</button>
        </form>
        <div className="vyron-admin-table-wrap"><table className="vyron-admin-table"><thead><tr><th>التاريخ</th><th>الإجمالي</th><th>الشريك</th><th>الحصة</th><th>المدفوع</th><th>الإجراء</th></tr></thead><tbody>{dueEntries.map(x=>{const paid=paidByDue(x);const remaining=Math.max(0,Number(x.amount_syp||0)-paid);return <tr key={x.id}><td>{data.distributions.find(d=>d.id===x.distribution_id)?.distribution_date || '—'}</td><td>{money(data.distributions.find(d=>d.id===x.distribution_id)?.total_amount_syp)}</td><td>{partnerName(x.partner_id)}</td><td>{money(x.amount_syp)}</td><td>{money(paid)}</td><td>{remaining>0?<button type="button" className="vyron-small-action gold" disabled={saving} onClick={()=>payDue(x)}>صرف المتبقي {money(remaining)}</button>:'مكتمل'}</td></tr>})}</tbody></table></div>
      </>}
      {tab === 'cash' && <div className="vyron-admin-table-wrap"><table className="vyron-admin-table"><thead><tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>ملاحظات</th></tr></thead><tbody>{data.cash.map(x=><tr key={x.id}><td>{new Date(x.created_at).toLocaleString('ar')}</td><td>{x.transaction_type}</td><td>{money(x.amount_syp ?? x.amount_usd)}</td><td>{x.notes || '—'}</td></tr>)}</tbody></table></div>}
    </>}
  </section>;
}
