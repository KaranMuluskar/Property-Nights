import {useEffect,useState} from 'react';
import type {Socket} from 'socket.io-client';
import type {Game} from '../shared/game.js';

const categories = [
  ['Purchases', /\bbought\b|\(purchase\)/i],
  ['Sales', /\bsold\b|sale proceeds/i],
  ['Rent', /\brent\b/i],
  ['Loans & repayments', /\b(?:loan|mortgage|installment|repaid|repayment|EMI)\b/i],
  ['Auctions', /\bauction\b|\bbids\b|\bwon\b(?! by deeds)/i],
  ['Agreements', /\bagreement\b|\bproposal\b|\bcounteroffer\b|\bnegotiation\b/i],
] as const;

function significant(entry: string) {
  return categories.some(([, pattern]) => pattern.test(entry)) ||
    /\bpaid\b|\bwon by deeds\b|\bmatch (?:begins|ended)\b|\bregular turns resume\b/i.test(entry);
}

type Catchup = {entries: string[]; truncated: boolean};

export function useTableCatchup(game: Game | null, player: string | undefined, socket: Socket | null) {
  const [notice, setNotice] = useState<Catchup>();
  useEffect(() => {
    setNotice(undefined);
    if (!game || !player || !socket) return;
    const room = game.id;
    const key = 'pn-seen:' + room + ':' + player;
    let away = true;
    let seen: number | null = null;
    try {
      const value = localStorage.getItem(key);
      if (value !== null && /^\d+$/.test(value)) seen = Number(value);
    } catch {}

    const record = (snapshot: Game) => {
      if (snapshot.id !== room || snapshot.historySequence === undefined) return;
      const sequence = snapshot.historySequence;
      if (seen !== null && sequence < seen) return;
      if (away && seen !== null && sequence > seen) {
        const missing = sequence - seen;
        const entries = snapshot.history.slice(0, missing).filter(significant);
        const truncated = missing > snapshot.history.length || entries.length > 4;
        if (entries.length || truncated) setNotice({entries: entries.slice(0, 4), truncated});
      }
      away = false;
      seen = sequence;
      try {localStorage.setItem(key, String(sequence));} catch {}
    };
    const disconnect = () => {away = true};
    socket.on('state', record);
    socket.on('disconnect', disconnect);
    if (socket.connected) record(game);
    return () => {
      socket.off('state', record);
      socket.off('disconnect', disconnect);
    };
  }, [game?.id, player, socket]);
  return {notice, dismiss: () => setNotice(undefined)};
}

export function FinancialHistory({entries}: {entries: string[]}) {
  const [filter, setFilter] = useState('All activity');
  const pattern = categories.find(([label]) => label === filter)?.[1];
  const shown = pattern ? entries.filter(entry => pattern.test(entry)) : entries;

  return <section className="feed finance-history">
    <label htmlFor="table-history" className="eyebrow">TABLE ACTIVITY</label>
    <select id="table-history" value={filter} onChange={event => setFilter(event.target.value)}>
      <option>All activity</option>
      {categories.map(([label]) => <option key={label}>{label}</option>)}
    </select>
    <ol aria-label={filter} tabIndex={0}>
      {shown.map((entry, index) => <li key={index}>{entry}</li>)}
      {shown.length === 0 && <li>No matching activity yet.</li>}
    </ol>
  </section>;
}
