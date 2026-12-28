import { useCallback, useEffect, useState } from 'react';
import { Search, Package, RotateCcw, Truck, CreditCard, X, Phone } from 'lucide-react';
import { api } from '../services/api.js';
import { StatusBadge, EmptyState, LoadingState, SectionHeader, RefreshButton } from '../components/UI.jsx';

export default function OrderManagement() {
  const [orders, setOrders] = useState([]);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (search = q) => {
    setLoading(true); setError('');
    try {
      const { orders: rows } = await api.orders(search);
      setOrders(rows);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }, [q]);

  useEffect(() => { load(q); }, [q]); // eslint-disable-line

  const reset = async () => {
    setBusy(true); setMessage(''); setError('');
    try {
      const { orders: rows, message: msg } = await api.resetOrders();
      setOrders(rows); setSelected(null); setMessage(msg);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Order Management</h2>
          <p className="text-xs text-slate-400">Six assessment orders · private phone digits are masked in the UI.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={reset} disabled={busy}><RotateCcw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Reset demo data</button>
          <RefreshButton onClick={() => load()} />
        </div>
      </div>

      {message && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">{message}</div>}
      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      <div className="card p-5">
        <SectionHeader title="Orders" subtitle={`${orders.length} record${orders.length === 1 ? '' : 's'}`} />
        <div className="relative mb-4">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by Order ID, customer, product or status…"
            className="input pl-10"
          />
        </div>

        {loading ? <LoadingState /> : orders.length === 0 ? (
          <EmptyState icon={Package} title="No orders found" description="Try another search term or reset the demo data." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 pr-3">Order ID</th>
                  <th className="py-2.5 pr-3">Customer</th>
                  <th className="py-2.5 pr-3">Product</th>
                  <th className="py-2.5 pr-3">Price</th>
                  <th className="py-2.5 pr-3">Payment</th>
                  <th className="py-2.5 pr-3">Delivery Status</th>
                  <th className="py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {orders.map((o) => (
                  <tr key={o.order_id} className="hover:bg-white/[0.025]">
                    <td className="py-3 pr-3 font-mono font-semibold text-violet-300">{o.order_id}</td>
                    <td className="py-3 pr-3 font-medium text-slate-200">{o.customer_name}</td>
                    <td className="py-3 pr-3 text-slate-400">{o.product_name}</td>
                    <td className="py-3 pr-3 font-semibold text-white">₹{Number(o.price).toLocaleString('en-IN')}</td>
                    <td className="py-3 pr-3"><StatusBadge status={o.payment_type} /></td>
                    <td className="py-3 pr-3"><StatusBadge status={o.status} /></td>
                    <td className="py-3">
                      <button className="text-xs font-semibold text-violet-300 hover:text-violet-200" onClick={() => setSelected(o)}>View details →</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div className="card w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-violet-300">Order Details</p>
                <h3 className="mt-1 text-xl font-bold text-white">{selected.order_id}</h3>
              </div>
              <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10" onClick={() => setSelected(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Customer</p><p className="mt-1 font-semibold text-white">{selected.customer_name}</p></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500 flex items-center gap-1"><Phone className="h-3 w-3" /> Phone (masked)</p><p className="mt-1 font-semibold text-white">•••• {selected.phone_last_four}</p></div>
              <div className="col-span-2 rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Product</p><p className="mt-1 font-semibold text-white">{selected.product_name}</p></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Price</p><p className="mt-1 font-semibold text-white">₹{Number(selected.price).toLocaleString('en-IN')}</p></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Payment type</p><div className="mt-1"><StatusBadge status={selected.payment_type} /></div></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500">Delivery status</p><div className="mt-1"><StatusBadge status={selected.status} /></div></div>
              <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-slate-500 flex items-center gap-1"><Truck className="h-3 w-3" /> Courier</p><p className="mt-1 font-semibold text-white">{selected.courier || 'Not dispatched'}</p></div>
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-violet-500/20 bg-violet-500/10 p-3 text-[11px] text-violet-200">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{selected.status === 'Processing'
                ? 'Eligible for cancellation after phone verification and explicit confirmation.'
                : 'Not cancellable (policy: only Processing orders can be cancelled).'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
