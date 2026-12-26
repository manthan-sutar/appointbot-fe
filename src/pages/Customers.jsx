import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import api from '../lib/api';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import { ScrollArea } from '../components/ui/scroll-area';
import { Textarea } from '../components/ui/textarea';
import { PageHeader } from '../components/shared/PageHeader';
import { toast } from 'sonner';

function formatDate(iso, tz = 'Asia/Kolkata') {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: tz,
  });
}

export default function Customers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'risk');
  const [selectedPhone, setSelectedPhone] = useState(searchParams.get('phone') || '');
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [selectedHistory, setSelectedHistory] = useState([]);
  const [selectedNotes, setSelectedNotes] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [tz, setTz] = useState('Asia/Kolkata');

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: b } = await api.get('/business');
      setTz(b.business?.timezone || 'Asia/Kolkata');
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (sort) params.set('sort', sort);
      const { data } = await api.get(`/business/customers?${params.toString()}`);
      setCustomers(data.customers || []);
    } catch (err) {
      setCustomers([]);
      setError(err.response?.data?.error || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [search, sort]);

  const loadCustomerDetail = useCallback(async (phone) => {
    if (!phone) return;
    setSelectedPhone(phone);
    setDetailLoading(true);
    try {
      const [profileRes, historyRes] = await Promise.all([
        api.get(`/business/customers/${encodeURIComponent(phone)}/profile`),
        api.get(`/business/customers/${encodeURIComponent(phone)}/history`),
      ]);
      setSelectedProfile(profileRes.data.customer || null);
      setSelectedHistory(historyRes.data.appointments || []);
      setSelectedNotes(historyRes.data.notes || []);
    } catch (err) {
      setSelectedProfile(null);
      setSelectedHistory([]);
      setSelectedNotes([]);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    const phone = searchParams.get('phone');
    if (phone) loadCustomerDetail(phone);
  }, [searchParams, loadCustomerDetail]);

  function onSearchChange(val) {
    setSearch(val);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (val.trim()) p.set('q', val.trim());
      else p.delete('q');
      return p;
    }, { replace: true });
  }

  function onSortChange(val) {
    setSort(val);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('sort', val);
      return p;
    }, { replace: true });
  }

  function openDetail(phone) {
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('phone', phone);
      return p;
    }, { replace: true });
  }

  async function addNote() {
    const text = noteInput.trim();
    if (!selectedPhone || !text) return;
    setNoteSaving(true);
    try {
      const { data } = await api.post(`/business/customers/${encodeURIComponent(selectedPhone)}/notes`, {
        note: text,
      });
      setSelectedNotes((prev) => [data.note, ...prev]);
      setNoteInput('');
    } finally {
      setNoteSaving(false);
    }
  }

  return (
    <div className="ab-page max-w-[1200px] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">Customers CRM</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Track customer history, spend, risk, and notes.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap gap-2 border-b border p-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
              <Input
                className="pl-9"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by name or phone..."
              />
            </div>
            <Select value={sort} onValueChange={onSortChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="risk">Sort: Risk</SelectItem>
                <SelectItem value="last_visit">Sort: Last Visit</SelectItem>
                <SelectItem value="spend">Sort: Spend</SelectItem>
                <SelectItem value="name">Sort: Name</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="p-4 text-sm text-muted-foreground">Loading customers...</div>
          ) : error ? (
            <div className="p-4 text-sm text-red-600">{error}</div>
          ) : (
            <div className="max-h-[65vh] overflow-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {['Customer', 'Phone', 'Last Visit', 'Spend', 'Risk'].map((h) => (
                      <th key={h} className="border-b border bg-muted/50 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.customer_phone} className={selectedPhone === c.customer_phone ? 'bg-blue-50/50' : ''}>
                      <td className="border-b border-slate-50 px-3 py-2 text-sm">
                        <button type="button" className="text-left text-blue-700 hover:underline" onClick={() => openDetail(c.customer_phone)}>
                          {c.customer_name || c.customer_phone}
                        </button>
                      </td>
                      <td className="border-b border-slate-50 px-3 py-2 font-mono text-xs text-muted-foreground">{c.customer_phone}</td>
                      <td className="border-b border-slate-50 px-3 py-2 text-sm text-muted-foreground">{formatDate(c.last_visit_at, tz)}</td>
                      <td className="border-b border-slate-50 px-3 py-2 text-sm text-foreground">₹{Math.round(Number(c.total_spend || 0))}</td>
                      <td className="border-b border-slate-50 px-3 py-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase"
                          style={{
                            background: c.risk_tier === 'high' ? '#fee2e2' : c.risk_tier === 'medium' ? '#fef3c7' : '#dcfce7',
                            color: c.risk_tier === 'high' ? '#991b1b' : c.risk_tier === 'medium' ? '#92400e' : '#166534',
                          }}
                        >
                          {c.risk_tier}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="rounded-xl border bg-card p-3 shadow-sm">
          {!selectedPhone ? (
            <div className="p-2 text-sm text-muted-foreground">Select a customer to view profile and notes.</div>
          ) : detailLoading ? (
            <div className="p-2 text-sm text-muted-foreground">Loading customer detail...</div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border p-3">
                <div className="text-sm font-semibold text-foreground">{selectedProfile?.customer_name || selectedPhone}</div>
                <div className="mt-1 text-xs text-muted-foreground">{selectedPhone}</div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded bg-muted/50 px-2 py-1">Visits: {selectedProfile?.completed_visits || 0}</div>
                  <div className="rounded bg-muted/50 px-2 py-1">Spend: ₹{Math.round(Number(selectedProfile?.total_spend || 0))}</div>
                </div>
              </div>

              <div>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Add Note</div>
                <div className="flex gap-2">
                  <Input
                    className="flex-1"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Write a quick note..."
                  />
                  <Button type="button" size="sm" onClick={addNote} disabled={noteSaving || !noteInput.trim()}>
                    {noteSaving ? 'Saving...' : 'Add'}
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recent Notes</div>
                  <div className="max-h-52 space-y-2 overflow-auto rounded-lg border p-2">
                    {selectedNotes.length ? selectedNotes.map((n) => (
                      <div key={n.id} className="rounded border bg-muted/50 px-2 py-2 text-xs">
                        <div>{n.note}</div>
                        <div className="mt-1 text-[11px] text-muted-foreground">{new Date(n.created_at).toLocaleString('en-IN')}</div>
                      </div>
                    )) : <div className="text-xs text-muted-foreground">No notes yet.</div>}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recent Appointments</div>
                  <div className="max-h-52 space-y-2 overflow-auto rounded-lg border p-2">
                    {selectedHistory.length ? selectedHistory.map((a) => (
                      <div key={a.id} className="rounded border bg-muted/50 px-2 py-2 text-xs">
                        <div className="font-medium text-foreground">{a.service_name || 'Service'}</div>
                        <div className="text-muted-foreground">{formatDate(a.scheduled_at, tz)}</div>
                        <div className="mt-1 uppercase tracking-wide text-muted-foreground">{a.status}</div>
                      </div>
                    )) : <div className="text-xs text-muted-foreground">No history yet.</div>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
