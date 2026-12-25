/** Bawaba: a portal for government services. */
import { dateName, money, type SiteLogic, type Text, westernDigits } from './core.ts';
import {
  Button,
  Check,
  Choice,
  Done,
  Field,
  Header,
  Pager,
  Select,
  Slider,
  useOptions,
  useUi,
} from './ui.tsx';

const FINES = [
  { id: 'f1', kind: 'speed', date: '2026-08-14', amount: 600 },
  { id: 'f2', kind: 'parking', date: '2026-09-02', amount: 150 },
  { id: 'f3', kind: 'phone', date: '2026-09-19', amount: 800 },
  { id: 'f4', kind: 'parking', date: '2026-10-07', amount: 200 },
  { id: 'f5', kind: 'speed', date: '2026-10-21', amount: 300 },
] as const;
const KINDS = {
  speed: { en: 'Speeding', ar: 'تجاوز السرعة' },
  parking: { en: 'Parking', ar: 'مخالفة مواقف' },
  phone: { en: 'Phone while driving', ar: 'استخدام الهاتف أثناء القيادة' },
} satisfies Record<string, Text>;

const REQUESTS = [
  { id: 'R-2041', name: { en: 'Birth certificate', ar: 'شهادة ميلاد' }, status: 'approved' },
  { id: 'R-2057', name: { en: 'Water connection', ar: 'توصيل المياه' }, status: 'review' },
  { id: 'R-2063', name: { en: 'Building permit', ar: 'رخصة بناء' }, status: 'approved' },
  { id: 'R-2078', name: { en: 'Address change', ar: 'تغيير العنوان' }, status: 'approved' },
  { id: 'R-2090', name: { en: 'Event permit', ar: 'تصريح فعالية' }, status: 'review' },
  { id: 'R-2102', name: { en: 'Shop sign permit', ar: 'تصريح لوحة محل' }, status: 'approved' },
  { id: 'R-2115', name: { en: 'Tree planting', ar: 'زراعة أشجار' }, status: 'review' },
  { id: 'R-2126', name: { en: 'Fishing licence', ar: 'رخصة صيد' }, status: 'rejected' },
  { id: 'R-2131', name: { en: 'Pet registration', ar: 'تسجيل حيوان أليف' }, status: 'approved' },
] as const;
const STATUS = {
  approved: { en: 'Approved', ar: 'مقبول' },
  review: { en: 'In review', ar: 'قيد المراجعة' },
  rejected: { en: 'Rejected', ar: 'مرفوض' },
} satisfies Record<string, Text>;
const PER_PAGE = 3;

const REASONS = {
  document: { en: 'I have a missing document', ar: 'لدي مستند ناقص' },
  mistake: { en: 'The decision has a mistake', ar: 'في القرار خطأ' },
  changed: { en: 'My situation has changed', ar: 'تغيرت ظروفي' },
} satisfies Record<string, Text>;

const ACTIVITIES = {
  food: { en: 'Food sales', ar: 'بيع الأغذية' },
  online: { en: 'Online sales', ar: 'البيع عبر الإنترنت' },
  repair: { en: 'Repairs', ar: 'أعمال الصيانة' },
} satisfies Record<string, Text>;

const CENTRES = {
  barsha: { en: 'Al Barsha centre', ar: 'مركز البرشاء' },
  deira: { en: 'Deira centre', ar: 'مركز ديرة' },
  jumeirah: { en: 'Jumeirah centre', ar: 'مركز جميرا' },
} satisfies Record<string, Text>;

const ZONES = {
  a: { en: 'Zone A', ar: 'المنطقة أ' },
  b: { en: 'Zone B', ar: 'المنطقة ب' },
  c: { en: 'Zone C', ar: 'المنطقة ج' },
} satisfies Record<string, Text>;

/** Weeks of the visit planner, each with its working days. */
const WEEKS = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'].map((from) => {
  const first = Date.parse(`${from}T00:00:00Z`);
  return [0, 1, 2, 3, 4].map((d) => new Date(first + d * 86_400_000).toISOString().slice(0, 10));
});
const HOURS = ['09:00', '11:00', '13:00', '15:00'];

export interface GovRecord {
  paid: string[];
  appeals: { request: string; reason: string }[];
  renewals: { years: string; activity: string; delivery: string }[];
  visits: { centre: string; date: string; time: string }[];
  permits: { months: number; zone: string; plate: string }[];
}

export interface GovState {
  record: GovRecord;
  page: 'home' | 'fines' | 'requests' | 'licence' | 'visit' | 'parking' | 'done';
  ticked: string[];
  requestPage: number;
  appealing: string | null;
  reason: string | null;
  licence: { step: number; years: string; activity: string | null; delivery: string };
  visit: { centre: string | null; week: number; slot: string | null };
  permit: { months: number; zone: string | null; plate: string };
}

export type GovAction =
  | { type: 'go'; page: GovState['page'] }
  | { type: 'tick'; id: string }
  | { type: 'pay' }
  | { type: 'request-page'; page: number }
  | { type: 'appeal'; id: string }
  | { type: 'reason'; id: string }
  | { type: 'send-appeal' }
  | { type: 'licence'; set: Partial<GovState['licence']> }
  | { type: 'renew' }
  | { type: 'visit'; set: Partial<GovState['visit']> }
  | { type: 'book' }
  | { type: 'permit'; set: Partial<GovState['permit']> }
  | { type: 'apply' };

const readPlate = (plate: string) => westernDigits(plate).trim();
const plateOk = (plate: string) => /^\d{5}$/.test(readPlate(plate));

export const gov: SiteLogic<GovState, GovAction> = {
  id: 'gov',
  initial: () => ({
    record: { paid: [], appeals: [], renewals: [], visits: [], permits: [] },
    page: 'home',
    ticked: [],
    requestPage: 0,
    appealing: null,
    reason: null,
    licence: { step: 0, years: '1', activity: null, delivery: 'post' },
    visit: { centre: null, week: 0, slot: null },
    permit: { months: 1, zone: null, plate: '' },
  }),
  reduce(s, a) {
    const save = (set: Partial<GovRecord>): GovState => ({
      ...s,
      page: 'done',
      record: { ...s.record, ...set },
    });
    switch (a.type) {
      case 'go':
        return { ...s, page: a.page };
      case 'tick':
        return {
          ...s,
          ticked: s.ticked.includes(a.id)
            ? s.ticked.filter((x) => x !== a.id)
            : [...s.ticked, a.id],
        };
      case 'pay':
        if (!s.ticked.length) return s;
        return { ...save({ paid: [...s.record.paid, ...s.ticked].sort() }), ticked: [] };
      case 'request-page':
        return { ...s, requestPage: a.page };
      case 'appeal':
        return { ...s, appealing: a.id, reason: null };
      case 'reason':
        return { ...s, reason: a.id };
      case 'send-appeal':
        if (!s.appealing || !s.reason) return s;
        return save({
          appeals: [...s.record.appeals, { request: s.appealing, reason: s.reason }],
        });
      case 'licence':
        return { ...s, licence: { ...s.licence, ...a.set } };
      case 'renew': {
        const { years, activity, delivery } = s.licence;
        if (!activity) return s;
        return save({ renewals: [...s.record.renewals, { years, activity, delivery }] });
      }
      case 'visit':
        return { ...s, visit: { ...s.visit, ...a.set } };
      case 'book': {
        const { centre, slot } = s.visit;
        if (!centre || !slot) return s;
        const [date, time] = slot.split(' ') as [string, string];
        return save({ visits: [...s.record.visits, { centre, date, time }] });
      }
      case 'permit':
        return { ...s, permit: { ...s.permit, ...a.set } };
      case 'apply': {
        const { months, zone, plate } = s.permit;
        if (!zone || !plateOk(plate)) return s;
        return save({ permits: [...s.record.permits, { months, zone, plate: readPlate(plate) }] });
      }
    }
  },
};

const PAGES = {
  home: { en: 'Services', ar: 'الخدمات' },
  fines: { en: 'Traffic fines', ar: 'المخالفات المرورية' },
  requests: { en: 'My requests', ar: 'طلباتي' },
  licence: { en: 'Trade licence', ar: 'الرخصة التجارية' },
  visit: { en: 'Book a visit', ar: 'حجز زيارة' },
  parking: { en: 'Parking permit', ar: 'تصريح مواقف' },
};
const ABOUT: Record<Exclude<keyof typeof PAGES, 'home'>, Text> = {
  fines: { en: 'See and pay your fines.', ar: 'اعرض مخالفاتك وادفعها.' },
  requests: {
    en: 'Follow your requests and appeal a decision.',
    ar: 'تابع طلباتك واعترض على قرار.',
  },
  licence: { en: 'Renew the licence of your business.', ar: 'جدد رخصة نشاطك التجاري.' },
  visit: { en: 'Choose a centre and a time.', ar: 'اختر المركز والوقت.' },
  parking: { en: 'Park near your home.', ar: 'أوقف سيارتك قرب منزلك.' },
};

const W = {
  open: { en: 'Open', ar: 'فتح' },
  pay: { en: 'Pay selected', ar: 'ادفع المحدد' },
  paid: { en: 'Paid', ar: 'مدفوعة' },
  page: { en: 'Page', ar: 'صفحة' },
  appeal: { en: 'Appeal', ar: 'اعتراض' },
  reason: { en: 'Reason', ar: 'السبب' },
  choose: { en: 'Choose', ar: 'اختر' },
  sendAppeal: { en: 'Send appeal', ar: 'إرسال الاعتراض' },
  step: { en: 'Step', ar: 'الخطوة' },
  years: { en: 'Renew for how many years?', ar: 'لكم سنة تريد التجديد؟' },
  activity: { en: 'Add an activity', ar: 'أضف نشاطاً' },
  delivery: { en: 'How should we send it?', ar: 'كيف نرسلها إليك؟' },
  post: { en: 'By post', ar: 'بالبريد' },
  email: { en: 'By email', ar: 'بالبريد الإلكتروني' },
  next: { en: 'Continue', ar: 'متابعة' },
  back: { en: 'Go back', ar: 'رجوع' },
  renew: { en: 'Renew licence', ar: 'تجديد الرخصة' },
  centre: { en: 'Centre', ar: 'المركز' },
  book: { en: 'Book visit', ar: 'تأكيد الزيارة' },
  months: { en: 'Length in months', ar: 'المدة بالأشهر' },
  zone: { en: 'Zone', ar: 'المنطقة' },
  plate: { en: 'Plate number (5 digits)', ar: 'رقم اللوحة (5 أرقام)' },
  apply: { en: 'Apply', ar: 'تقديم الطلب' },
  done: { en: 'Your request was received.', ar: 'تم استلام طلبك.' },
  home: { en: 'Back to services', ar: 'العودة إلى الخدمات' },
} satisfies Record<string, Text>;

type Props = { s: GovState; send(a: GovAction): void };

export function GovView({ s, send }: Props) {
  const { t } = useUi();
  const Page = {
    fines: Fines,
    requests: Requests,
    licence: Licence,
    visit: Visit,
    parking: Parking,
  };
  const Current = s.page === 'home' || s.page === 'done' ? null : Page[s.page];
  return (
    <>
      <Header
        brand={t({ en: 'Bawaba', ar: 'بوابة' })}
        pages={PAGES}
        page={s.page}
        onGo={(page) => send({ type: 'go', page })}
      />
      <div class="body">
        {s.page === 'home' && (
          <section class="stack">
            <h1>{t(PAGES.home)}</h1>
            <div class="grid three">
              {(Object.keys(ABOUT) as (keyof typeof ABOUT)[]).map((id) => (
                <article key={id} class="card">
                  <h2>{t(PAGES[id])}</h2>
                  <p>{t(ABOUT[id])}</p>
                  <Button c={`open:${id}`} onClick={() => send({ type: 'go', page: id })}>
                    {t(W.open)}
                  </Button>
                </article>
              ))}
            </div>
          </section>
        )}
        {Current && <Current s={s} send={send} />}
        {s.page === 'done' && (
          <Done
            title={t(W.done)}
            back={t(W.home)}
            onBack={() => send({ type: 'go', page: 'home' })}
          />
        )}
      </div>
    </>
  );
}

function Fines({ s, send }: Props) {
  const { t, lang } = useUi();
  return (
    <section class="stack">
      <h1>{t(PAGES.fines)}</h1>
      {FINES.map((f) => (
        <article key={f.id} class="panel line">
          {s.record.paid.includes(f.id) ? (
            <small>{t(W.paid)}</small>
          ) : (
            <Check
              c={`fine:${f.id}`}
              label={t(KINDS[f.kind])}
              on={s.ticked.includes(f.id)}
              onChange={() => send({ type: 'tick', id: f.id })}
            />
          )}
          <small class="push">{dateName(f.date, lang)}</small>
          <b>{money(f.amount, lang)}</b>
        </article>
      ))}
      <Button c="pay" kind="main" disabled={!s.ticked.length} onClick={() => send({ type: 'pay' })}>
        {t(W.pay)}
      </Button>
    </section>
  );
}

function Requests({ s, send }: Props) {
  const { t } = useUi();
  const options = useOptions();
  const pages = Math.ceil(REQUESTS.length / PER_PAGE);
  const from = s.requestPage * PER_PAGE;
  return (
    <section class="stack">
      <h1>{t(PAGES.requests)}</h1>
      {REQUESTS.slice(from, from + PER_PAGE).map((r) => (
        <article key={r.id} class="panel">
          <div class="row">
            <div class="stack tight">
              <h2>{t(r.name)}</h2>
              <small>{r.id}</small>
            </div>
            <b class={r.status}>{t(STATUS[r.status])}</b>
            {r.status === 'rejected' && (
              <Button c={`appeal:${r.id}`} onClick={() => send({ type: 'appeal', id: r.id })}>
                {t(W.appeal)}
              </Button>
            )}
          </div>
          {s.appealing === r.id && (
            <>
              <Select
                c="reason"
                label={t(W.reason)}
                value={s.reason}
                placeholder={t(W.choose)}
                options={options(REASONS)}
                onChange={(id) => send({ type: 'reason', id })}
              />
              <Button
                c="send-appeal"
                kind="main"
                disabled={!s.reason}
                onClick={() => send({ type: 'send-appeal' })}
              >
                {t(W.sendAppeal)}
              </Button>
            </>
          )}
        </article>
      ))}
      <Pager
        c="requests"
        title={`${t(W.page)} ${s.requestPage + 1} / ${pages}`}
        canPrev={s.requestPage > 0}
        canNext={s.requestPage < pages - 1}
        onMove={(d) => send({ type: 'request-page', page: s.requestPage + d })}
      />
    </section>
  );
}

function Licence({ s, send }: Props) {
  const { t } = useUi();
  const options = useOptions();
  const { step, years, activity, delivery } = s.licence;
  const set = (next: Partial<GovState['licence']>) => send({ type: 'licence', set: next });
  return (
    <section class="narrow panel">
      <small>{`${t(W.step)} ${step + 1} / 3`}</small>
      <h1>{t(PAGES.licence)}</h1>
      {step === 0 && (
        <Choice
          c="years"
          label={t(W.years)}
          value={years}
          options={['1', '2', '3'].map((id) => ({ id, label: id }))}
          onChange={(id) => set({ years: id })}
        />
      )}
      {step === 1 && (
        <Select
          c="activity"
          label={t(W.activity)}
          value={activity}
          placeholder={t(W.choose)}
          options={options(ACTIVITIES)}
          onChange={(id) => set({ activity: id })}
        />
      )}
      {step === 2 && (
        <Choice
          c="send"
          label={t(W.delivery)}
          value={delivery}
          options={options({ post: W.post, email: W.email })}
          onChange={(id) => set({ delivery: id })}
        />
      )}
      <div class="row">
        <Button c="step:back" disabled={step === 0} onClick={() => set({ step: step - 1 })}>
          {t(W.back)}
        </Button>
        {step < 2 ? (
          <Button
            c="step:next"
            kind="main"
            disabled={step === 1 && !activity}
            onClick={() => set({ step: step + 1 })}
          >
            {t(W.next)}
          </Button>
        ) : (
          <Button c="renew" kind="main" onClick={() => send({ type: 'renew' })}>
            {t(W.renew)}
          </Button>
        )}
      </div>
    </section>
  );
}

function Visit({ s, send }: Props) {
  const { t, lang } = useUi();
  const options = useOptions();
  const { centre, week, slot } = s.visit;
  const days = WEEKS[week]!;
  const set = (next: Partial<GovState['visit']>) => send({ type: 'visit', set: next });
  return (
    <section class="stack">
      <h1>{t(PAGES.visit)}</h1>
      <Choice
        c="centre"
        label={t(W.centre)}
        value={centre}
        options={options(CENTRES)}
        onChange={(id) => set({ centre: id })}
      />
      <div class="panel">
        <Pager
          c="week"
          title={dateName(days[0]!, lang)}
          canPrev={week > 0}
          canNext={week < WEEKS.length - 1}
          onMove={(d) => set({ week: week + d })}
        />
        <div class="planner">
          {days.map((date) => (
            <div key={date} class="stack tight">
              <small>{dateName(date, lang)}</small>
              {HOURS.map((time) => {
                const id = `${date} ${time}`;
                return (
                  <button
                    type="button"
                    key={id}
                    data-c={`slot:${id}`}
                    class={id === slot ? 'on' : ''}
                    onClick={() => set({ slot: id })}
                  >
                    {time}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <Button
        c="book"
        kind="main"
        disabled={!centre || !slot}
        onClick={() => send({ type: 'book' })}
      >
        {t(W.book)}
      </Button>
    </section>
  );
}

function Parking({ s, send }: Props) {
  const { t } = useUi();
  const options = useOptions();
  const { months, zone, plate } = s.permit;
  const set = (next: Partial<GovState['permit']>) => send({ type: 'permit', set: next });
  return (
    <section class="narrow panel">
      <h1>{t(PAGES.parking)}</h1>
      <Slider
        c="months"
        label={t(W.months)}
        value={months}
        min={1}
        max={12}
        step={1}
        format={String}
        onChange={(value) => set({ months: value })}
      />
      <Choice
        c="zone"
        label={t(W.zone)}
        value={zone}
        options={options(ZONES)}
        onChange={(id) => set({ zone: id })}
      />
      <Field
        c="plate"
        label={t(W.plate)}
        value={plate}
        onInput={(value) => set({ plate: value })}
      />
      <Button
        c="apply"
        kind="main"
        disabled={!zone || !plateOk(plate)}
        onClick={() => send({ type: 'apply' })}
      >
        {t(W.apply)}
      </Button>
    </section>
  );
}
