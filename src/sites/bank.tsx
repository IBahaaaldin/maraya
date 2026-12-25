/** Mizan: a bank with three accounts and a card. All money here is invented. */
import {
  addMonths,
  dateName,
  money,
  monthName,
  type SiteLogic,
  type Text,
  TODAY,
  toNumber,
} from './core.ts';
import {
  Button,
  Calendar,
  Done,
  Field,
  Header,
  Pager,
  Select,
  Slider,
  Toggle,
  useOptions,
  useUi,
} from './ui.tsx';

const ACCOUNTS = {
  current: { en: 'Current account', ar: 'الحساب الجاري' },
  savings: { en: 'Savings account', ar: 'حساب التوفير' },
  travel: { en: 'Travel account', ar: 'حساب السفر' },
} satisfies Record<string, Text>;
type Account = keyof typeof ACCOUNTS;

const PEOPLE = {
  saeed: { en: 'Mariam Saeed', ar: 'مريم سعيد' },
  saleh: { en: 'Mariam Saleh', ar: 'مريم صالح' },
  karim: { en: 'Yousef Karim', ar: 'يوسف كريم' },
  kamal: { en: 'Yousef Kamal', ar: 'يوسف كمال' },
} satisfies Record<string, Text>;

const PURPOSES = {
  rent: { en: 'Rent', ar: 'إيجار' },
  family: { en: 'Family support', ar: 'دعم عائلي' },
  school: { en: 'School fees', ar: 'رسوم مدرسية' },
} satisfies Record<string, Text>;

const PAYMENTS = [
  {
    id: 'p1',
    date: '2026-08-05',
    to: { en: 'Marsa Supermarket', ar: 'سوبرماركت مرسى' },
    amount: 412,
  },
  {
    id: 'p2',
    date: '2026-08-17',
    to: { en: 'Rimal Electronics', ar: 'إلكترونيات رمال' },
    amount: 2350,
  },
  {
    id: 'p3',
    date: '2026-09-03',
    to: { en: 'Marsa Supermarket', ar: 'سوبرماركت مرسى' },
    amount: 389,
  },
  { id: 'p4', date: '2026-09-11', to: { en: 'Sidra Furniture', ar: 'أثاث سدرة' }, amount: 1840 },
  { id: 'p5', date: '2026-09-20', to: { en: 'Wahat Travel', ar: 'واحة للسفر' }, amount: 1480 },
  { id: 'p6', date: '2026-09-27', to: { en: 'Qahwa House', ar: 'بيت القهوة' }, amount: 64 },
  {
    id: 'p7',
    date: '2026-10-08',
    to: { en: 'Marsa Supermarket', ar: 'سوبرماركت مرسى' },
    amount: 455,
  },
  {
    id: 'p8',
    date: '2026-10-22',
    to: { en: 'Rimal Electronics', ar: 'إلكترونيات رمال' },
    amount: 3120,
  },
  { id: 'p9', date: '2026-11-01', to: { en: 'Qahwa House', ar: 'بيت القهوة' }, amount: 38 },
];

export interface BankRecord {
  balances: Record<Account, number>;
  sent: { to: string; amount: number; purpose: string }[];
  standing: { to: string; amount: number; from: string }[];
  card: { limit: number; online: boolean; abroad: boolean; cash: boolean };
  disputes: string[];
}

export interface BankState {
  record: BankRecord;
  page: 'accounts' | 'send' | 'standing' | 'move' | 'card' | 'payments' | 'done';
  send: { to: string | null; amount: string; purpose: string | null };
  standing: { to: string | null; amount: string; month: string; from: string | null };
  move: { from: Account; to: Account; amount: string };
  card: BankRecord['card'];
  month: string;
}

export type BankAction =
  | { type: 'go'; page: BankState['page'] }
  | { type: 'send'; set: Partial<BankState['send']> }
  | { type: 'send-money' }
  | { type: 'standing'; set: Partial<BankState['standing']> }
  | { type: 'save-standing' }
  | { type: 'move'; set: Partial<BankState['move']> }
  | { type: 'swap' }
  | { type: 'move-money' }
  | { type: 'card'; set: Partial<BankState['card']> }
  | { type: 'save-card' }
  | { type: 'month'; month: string }
  | { type: 'dispute'; id: string };

const CARD = { limit: 8000, online: true, abroad: true, cash: true };
const valid = (amount: string, most: number) => {
  const n = toNumber(amount);
  return n > 0 && n <= most;
};
const canSend = (s: BankState) =>
  !!s.send.to && !!s.send.purpose && valid(s.send.amount, s.record.balances.current);
const canStand = (s: BankState) =>
  !!s.standing.to && !!s.standing.from && valid(s.standing.amount, 100_000);
const canMove = (s: BankState) =>
  s.move.from !== s.move.to && valid(s.move.amount, s.record.balances[s.move.from]);

export const bank: SiteLogic<BankState, BankAction> = {
  id: 'bank',
  initial: () => ({
    record: {
      balances: { current: 14_260, savings: 38_500, travel: 2_900 },
      sent: [],
      standing: [],
      card: CARD,
      disputes: [],
    },
    page: 'accounts',
    send: { to: null, amount: '', purpose: null },
    standing: { to: null, amount: '', month: TODAY.slice(0, 7), from: null },
    move: { from: 'current', to: 'savings', amount: '' },
    card: CARD,
    month: TODAY.slice(0, 7),
  }),
  reduce(s, a) {
    const save = (set: Partial<BankRecord>): BankState => ({
      ...s,
      page: 'done',
      record: { ...s.record, ...set },
    });
    const { balances } = s.record;
    switch (a.type) {
      case 'go':
        return { ...s, page: a.page };
      case 'send':
        return { ...s, send: { ...s.send, ...a.set } };
      case 'send-money': {
        if (!canSend(s)) return s;
        const amount = toNumber(s.send.amount);
        return save({
          balances: { ...balances, current: balances.current - amount },
          sent: [...s.record.sent, { to: s.send.to!, amount, purpose: s.send.purpose! }],
        });
      }
      case 'standing':
        return { ...s, standing: { ...s.standing, ...a.set } };
      case 'save-standing': {
        if (!canStand(s)) return s;
        const { to, amount, from } = s.standing;
        return save({
          standing: [...s.record.standing, { to: to!, amount: toNumber(amount), from: from! }],
        });
      }
      case 'move':
        return { ...s, move: { ...s.move, ...a.set } };
      case 'swap':
        return { ...s, move: { ...s.move, from: s.move.to, to: s.move.from } };
      case 'move-money': {
        if (!canMove(s)) return s;
        const { from, to } = s.move;
        const amount = toNumber(s.move.amount);
        return save({
          balances: { ...balances, [from]: balances[from] - amount, [to]: balances[to] + amount },
        });
      }
      case 'card':
        return { ...s, card: { ...s.card, ...a.set } };
      case 'save-card':
        return save({ card: s.card });
      case 'month':
        return { ...s, month: a.month };
      case 'dispute':
        return save({ disputes: [...s.record.disputes, a.id] });
    }
  },
};

const PAGES = {
  accounts: { en: 'Accounts', ar: 'الحسابات' },
  send: { en: 'Send money', ar: 'إرسال المال' },
  standing: { en: 'Standing orders', ar: 'الأوامر الدائمة' },
  move: { en: 'Between my accounts', ar: 'بين حساباتي' },
  card: { en: 'My card', ar: 'بطاقتي' },
  payments: { en: 'Card payments', ar: 'مدفوعات البطاقة' },
};

const W = {
  to: { en: 'To', ar: 'إلى' },
  from: { en: 'From', ar: 'من' },
  amount: { en: 'Amount in AED', ar: 'المبلغ بالدرهم' },
  purpose: { en: 'Purpose', ar: 'الغرض' },
  choose: { en: 'Choose', ar: 'اختر' },
  sendNow: { en: 'Send', ar: 'إرسال' },
  first: {
    en: 'First payment. It then repeats every month.',
    ar: 'الدفعة الأولى، ثم تتكرر كل شهر.',
  },
  saveStanding: { en: 'Set up standing order', ar: 'إنشاء الأمر الدائم' },
  swap: { en: 'Swap', ar: 'تبديل' },
  move: { en: 'Move money', ar: 'تحويل' },
  limit: { en: 'Monthly limit', ar: 'الحد الشهري' },
  online: { en: 'Online purchases', ar: 'الشراء عبر الإنترنت' },
  abroad: { en: 'Use abroad', ar: 'الاستخدام في الخارج' },
  cash: { en: 'Cash machines', ar: 'أجهزة الصراف' },
  save: { en: 'Save changes', ar: 'حفظ التغييرات' },
  report: { en: 'Not mine', ar: 'ليست لي' },
  done: { en: 'Done. Your request is complete.', ar: 'تم تنفيذ طلبك.' },
  back: { en: 'Back to accounts', ar: 'العودة إلى الحسابات' },
} satisfies Record<string, Text>;

type Props = { s: BankState; send(a: BankAction): void };

export function BankView({ s, send }: Props) {
  const { t, lang } = useUi();
  const Page = { send: Send, standing: Standing, move: Move, card: Card, payments: Payments };
  const Current = s.page === 'accounts' || s.page === 'done' ? null : Page[s.page];
  return (
    <>
      <Header
        brand={t({ en: 'Mizan Bank', ar: 'بنك ميزان' })}
        pages={PAGES}
        page={s.page}
        onGo={(page) => send({ type: 'go', page })}
      />
      <div class="body">
        {s.page === 'accounts' && (
          <section class="stack">
            <h1>{t(PAGES.accounts)}</h1>
            {(Object.keys(ACCOUNTS) as Account[]).map((id) => (
              <article key={id} class="panel line">
                <h2 class="push">{t(ACCOUNTS[id])}</h2>
                <b class="price">{money(s.record.balances[id], lang)}</b>
              </article>
            ))}
          </section>
        )}
        {Current && <Current s={s} send={send} />}
        {s.page === 'done' && (
          <Done
            title={t(W.done)}
            back={t(W.back)}
            onBack={() => send({ type: 'go', page: 'accounts' })}
          />
        )}
      </div>
    </>
  );
}

function Send({ s, send }: Props) {
  const { t } = useUi();
  const options = useOptions();
  const set = (next: Partial<BankState['send']>) => send({ type: 'send', set: next });
  return (
    <section class="narrow panel">
      <h1>{t(PAGES.send)}</h1>
      <Select
        c="to"
        label={t(W.to)}
        value={s.send.to}
        placeholder={t(W.choose)}
        options={options(PEOPLE)}
        onChange={(to) => set({ to })}
      />
      <Field
        c="amount"
        label={t(W.amount)}
        value={s.send.amount}
        onInput={(amount) => set({ amount })}
      />
      <Select
        c="purpose"
        label={t(W.purpose)}
        value={s.send.purpose}
        placeholder={t(W.choose)}
        options={options(PURPOSES)}
        onChange={(purpose) => set({ purpose })}
      />
      <Button
        c="send-money"
        kind="main"
        disabled={!canSend(s)}
        onClick={() => send({ type: 'send-money' })}
      >
        {t(W.sendNow)}
      </Button>
    </section>
  );
}

function Standing({ s, send }: Props) {
  const { t } = useUi();
  const options = useOptions();
  const { to, amount, month, from } = s.standing;
  const set = (next: Partial<BankState['standing']>) => send({ type: 'standing', set: next });
  return (
    <section class="stack">
      <h1>{t(PAGES.standing)}</h1>
      <div class="split">
        <div class="panel">
          <Select
            c="to"
            label={t(W.to)}
            value={to}
            placeholder={t(W.choose)}
            options={options(PEOPLE)}
            onChange={(id) => set({ to: id })}
          />
          <Field
            c="amount"
            label={t(W.amount)}
            value={amount}
            onInput={(value) => set({ amount: value })}
          />
          <Button
            c="save-standing"
            kind="main"
            disabled={!canStand(s)}
            onClick={() => send({ type: 'save-standing' })}
          >
            {t(W.saveStanding)}
          </Button>
        </div>
        <div class="panel">
          <small>{t(W.first)}</small>
          <Calendar
            c="day"
            month={month}
            first="2026-11"
            last="2027-03"
            value={from}
            isFree={(d) => d > TODAY}
            onMonth={(next) => set({ month: next })}
            onPick={(date) => set({ from: date })}
          />
        </div>
      </div>
    </section>
  );
}

function Move({ s, send }: Props) {
  const { t } = useUi();
  const options = useOptions();
  const set = (next: Partial<BankState['move']>) => send({ type: 'move', set: next });
  return (
    <section class="narrow panel">
      <h1>{t(PAGES.move)}</h1>
      <div class="row end">
        <Select
          c="from"
          label={t(W.from)}
          value={s.move.from}
          placeholder=""
          options={options(ACCOUNTS)}
          onChange={(id) => set({ from: id as Account })}
        />
        <Select
          c="into"
          label={t(W.to)}
          value={s.move.to}
          placeholder=""
          options={options(ACCOUNTS)}
          onChange={(id) => set({ to: id as Account })}
        />
      </div>
      <Button c="swap" onClick={() => send({ type: 'swap' })}>
        {t(W.swap)}
      </Button>
      <Field
        c="amount"
        label={t(W.amount)}
        value={s.move.amount}
        onInput={(amount) => set({ amount })}
      />
      <Button
        c="move-money"
        kind="main"
        disabled={!canMove(s)}
        onClick={() => send({ type: 'move-money' })}
      >
        {t(W.move)}
      </Button>
    </section>
  );
}

function Card({ s, send }: Props) {
  const { t, lang } = useUi();
  const set = (next: Partial<BankState['card']>) => send({ type: 'card', set: next });
  return (
    <section class="narrow panel">
      <h1>{t(PAGES.card)}</h1>
      <Slider
        c="limit"
        label={t(W.limit)}
        value={s.card.limit}
        min={500}
        max={10_000}
        step={500}
        format={(v) => money(v, lang)}
        onChange={(limit) => set({ limit })}
      />
      {(['online', 'abroad', 'cash'] as const).map((id) => (
        <Toggle
          key={id}
          c={`allow:${id}`}
          label={t(W[id])}
          on={s.card[id]}
          onChange={() => set({ [id]: !s.card[id] })}
        />
      ))}
      <Button c="save-card" kind="main" onClick={() => send({ type: 'save-card' })}>
        {t(W.save)}
      </Button>
    </section>
  );
}

function Payments({ s, send }: Props) {
  const { t, lang } = useUi();
  return (
    <section class="stack">
      <h1>{t(PAGES.payments)}</h1>
      <Pager
        c="month"
        title={monthName(s.month, lang)}
        canPrev={s.month > '2026-08'}
        canNext={s.month < TODAY.slice(0, 7)}
        onMove={(d) => send({ type: 'month', month: addMonths(s.month, d) })}
      />
      {PAYMENTS.filter((p) => p.date.startsWith(s.month)).map((p) => (
        <article key={p.id} class="panel line">
          <div class="stack tight">
            <h2>{t(p.to)}</h2>
            <small>{dateName(p.date, lang)}</small>
          </div>
          <b>{money(p.amount, lang)}</b>
          <Button
            c={`dispute:${p.id}`}
            disabled={s.record.disputes.includes(p.id)}
            onClick={() => send({ type: 'dispute', id: p.id })}
          >
            {t(W.report)}
          </Button>
        </article>
      ))}
    </section>
  );
}
