/** Shifa: a clinic where patients book, move and cancel visits. */
import { dateName, money, type SiteLogic, type Text, TODAY, weekday } from './core.ts';
import {
  Button,
  Calendar,
  Check,
  Choice,
  Done,
  Header,
  Select,
  Slider,
  useOptions,
  useUi,
} from './ui.tsx';

const SPECIALTIES = {
  children: { en: 'Children', ar: 'طب الأطفال' },
  skin: { en: 'Skin', ar: 'الجلدية' },
  teeth: { en: 'Dentistry', ar: 'الأسنان' },
  heart: { en: 'Heart', ar: 'القلب' },
} satisfies Record<string, Text>;
type Specialty = keyof typeof SPECIALTIES;

interface Doctor {
  id: string;
  name: Text;
  specialty: Specialty;
  speaks: Text;
  fee: number;
  soon: [string, string][];
}

export const DOCTORS: Doctor[] = [
  {
    id: 'layla',
    name: { en: 'Dr. Layla Haddad', ar: 'د. ليلى حداد' },
    specialty: 'heart',
    speaks: { en: 'Arabic, English', ar: 'العربية والإنجليزية' },
    fee: 450,
    soon: [
      ['2026-11-09', '11:00'],
      ['2026-11-12', '09:30'],
    ],
  },
  {
    id: 'omar',
    name: { en: 'Dr. Omar Nasser', ar: 'د. عمر ناصر' },
    specialty: 'skin',
    speaks: { en: 'Arabic, English', ar: 'العربية والإنجليزية' },
    fee: 380,
    soon: [
      ['2026-11-05', '14:00'],
      ['2026-11-10', '10:00'],
    ],
  },
  {
    id: 'priya',
    name: { en: 'Dr. Priya Menon', ar: 'د. بريا مينون' },
    specialty: 'children',
    speaks: { en: 'English, Hindi', ar: 'الإنجليزية والهندية' },
    fee: 320,
    soon: [
      ['2026-11-11', '16:30'],
      ['2026-11-04', '09:00'],
    ],
  },
  {
    id: 'sami',
    name: { en: 'Dr. Sami Khoury', ar: 'د. سامي خوري' },
    specialty: 'children',
    speaks: { en: 'Arabic, French', ar: 'العربية والفرنسية' },
    fee: 300,
    soon: [
      ['2026-11-03', '09:00'],
      ['2026-11-06', '12:00'],
    ],
  },
  {
    id: 'rahul',
    name: { en: 'Dr. Rahul Shah', ar: 'د. راهول شاه' },
    specialty: 'teeth',
    speaks: { en: 'English, Hindi', ar: 'الإنجليزية والهندية' },
    fee: 290,
    soon: [
      ['2026-11-03', '13:00'],
      ['2026-11-16', '15:00'],
    ],
  },
  {
    id: 'huda',
    name: { en: 'Dr. Huda Salem', ar: 'د. هدى سالم' },
    specialty: 'teeth',
    speaks: { en: 'Arabic, English', ar: 'العربية والإنجليزية' },
    fee: 310,
    soon: [
      ['2026-11-08', '10:30'],
      ['2026-11-17', '09:00'],
    ],
  },
];
const doctor = (id: string) => DOCTORS.find((d) => d.id === id)!;

const TIMES = ['09:00', '09:30', '10:30', '11:00', '13:30', '15:00', '16:00', '17:30'];

const ALLERGIES = {
  penicillin: { en: 'Penicillin', ar: 'البنسلين' },
  nuts: { en: 'Nuts', ar: 'المكسرات' },
  dust: { en: 'Dust', ar: 'الغبار' },
  latex: { en: 'Latex', ar: 'اللاتكس' },
} satisfies Record<string, Text>;
type Allergy = keyof typeof ALLERGIES;

interface Visit {
  id: string;
  doctor: string;
  date: string;
  time: string;
  status: 'booked' | 'cancelled';
}

export interface ClinicRecord {
  visits: Visit[];
  forms: { pain: number; allergies: Allergy[]; smoker: 'yes' | 'no' }[];
}

export interface ClinicState {
  record: ClinicRecord;
  page: 'doctors' | 'visits' | 'form' | 'pick' | 'done';
  specialty: Specialty | 'all';
  doctor: string;
  moving: string | null;
  month: string;
  date: string | null;
  time: string | null;
  form: { pain: number; allergies: Allergy[]; smoker: 'yes' | 'no' };
  thanks: 'booked' | 'moved' | 'form';
}

export type ClinicAction =
  | { type: 'go'; page: ClinicState['page'] }
  | { type: 'specialty'; id: ClinicState['specialty'] }
  | { type: 'choose'; doctor: string; moving: string | null }
  | { type: 'month'; month: string }
  | { type: 'date'; date: string }
  | { type: 'time'; time: string }
  | { type: 'confirm' }
  | { type: 'quick'; doctor: string; date: string; time: string }
  | { type: 'cancel'; id: string }
  | { type: 'form'; set: Partial<ClinicState['form']> }
  | { type: 'send-form' };

const FORM: ClinicState['form'] = { pain: 0, allergies: [], smoker: 'no' };

export const clinic: SiteLogic<ClinicState, ClinicAction> = {
  id: 'clinic',
  initial: () => ({
    record: {
      visits: [
        { id: 'v1', doctor: 'omar', date: '2026-11-18', time: '10:30', status: 'booked' },
        { id: 'v2', doctor: 'huda', date: '2026-11-24', time: '09:00', status: 'booked' },
        { id: 'v3', doctor: 'omar', date: '2026-12-02', time: '10:30', status: 'booked' },
      ],
      forms: [],
    },
    page: 'doctors',
    specialty: 'all',
    doctor: 'layla',
    moving: null,
    month: TODAY.slice(0, 7),
    date: null,
    time: null,
    form: FORM,
    thanks: 'booked',
  }),
  reduce(s, a) {
    const book = (id: string, date: string, time: string): ClinicState => ({
      ...s,
      page: 'done',
      thanks: 'booked',
      record: {
        ...s.record,
        visits: [
          ...s.record.visits,
          { id: `v${s.record.visits.length + 1}`, doctor: id, date, time, status: 'booked' },
        ],
      },
    });
    const visits = (id: string, set: Partial<Visit>) =>
      s.record.visits.map((v) => (v.id === id ? { ...v, ...set } : v));
    switch (a.type) {
      case 'go':
        return { ...s, page: a.page };
      case 'specialty':
        return { ...s, specialty: a.id };
      case 'choose':
        return {
          ...s,
          page: 'pick',
          doctor: a.doctor,
          moving: a.moving,
          month: TODAY.slice(0, 7),
          date: null,
          time: null,
        };
      case 'month':
        return { ...s, month: a.month };
      case 'date':
        return { ...s, date: a.date, time: null };
      case 'time':
        return { ...s, time: a.time };
      case 'confirm': {
        const { date, time, moving } = s;
        if (!date || !time) return s;
        if (!moving) return book(s.doctor, date, time);
        const record = { ...s.record, visits: visits(moving, { date, time }) };
        return { ...s, page: 'done', thanks: 'moved', record };
      }
      case 'quick':
        return book(a.doctor, a.date, a.time);
      case 'cancel':
        return { ...s, record: { ...s.record, visits: visits(a.id, { status: 'cancelled' }) } };
      case 'form':
        return { ...s, form: { ...s.form, ...a.set } };
      case 'send-form': {
        const form = { ...s.form, allergies: [...s.form.allergies].sort() };
        const record = { ...s.record, forms: [...s.record.forms, form] };
        return { ...s, page: 'done', thanks: 'form', record };
      }
    }
  },
};

const PAGES = {
  doctors: { en: 'Doctors', ar: 'الأطباء' },
  visits: { en: 'My appointments', ar: 'مواعيدي' },
  form: { en: 'Before your visit', ar: 'قبل زيارتك' },
};

const W = {
  specialty: { en: 'Specialty', ar: 'التخصص' },
  all: { en: 'All specialties', ar: 'كل التخصصات' },
  speaks: { en: 'Speaks', ar: 'يتحدث' },
  fee: { en: 'Fee', ar: 'الرسوم' },
  soon: { en: 'Next appointments', ar: 'أقرب المواعيد' },
  other: { en: 'Choose another date', ar: 'اختر تاريخاً آخر' },
  pick: { en: 'Pick a date and time', ar: 'اختر التاريخ والوقت' },
  times: { en: 'Available times', ar: 'الأوقات المتاحة' },
  first: { en: 'Choose a date first.', ar: 'اختر التاريخ أولاً.' },
  confirm: { en: 'Confirm appointment', ar: 'تأكيد الموعد' },
  move: { en: 'Change date', ar: 'تغيير الموعد' },
  cancel: { en: 'Cancel', ar: 'إلغاء' },
  cancelled: { en: 'Cancelled', ar: 'ملغى' },
  pain: { en: 'How strong is your pain?', ar: 'ما شدة الألم لديك؟' },
  allergies: { en: 'Allergies', ar: 'الحساسية' },
  smoker: { en: 'Do you smoke?', ar: 'هل تدخن؟' },
  yes: { en: 'Yes', ar: 'نعم' },
  no: { en: 'No', ar: 'لا' },
  send: { en: 'Send form', ar: 'إرسال النموذج' },
  booked: { en: 'Your appointment is booked.', ar: 'تم حجز موعدك.' },
  moved: { en: 'Your appointment has been moved.', ar: 'تم تغيير موعدك.' },
  form: { en: 'We have received your form.', ar: 'استلمنا نموذجك.' },
  back: { en: 'Back to doctors', ar: 'العودة إلى الأطباء' },
} satisfies Record<string, Text>;

type Props = { s: ClinicState; send(a: ClinicAction): void };

export function ClinicView({ s, send }: Props) {
  const { t } = useUi();
  return (
    <>
      <Header
        brand={t({ en: 'Shifa Clinic', ar: 'عيادة شفاء' })}
        pages={PAGES}
        page={s.page}
        onGo={(page) => send({ type: 'go', page })}
      />
      <div class="body">
        {s.page === 'doctors' && <Doctors s={s} send={send} />}
        {s.page === 'pick' && <Pick s={s} send={send} />}
        {s.page === 'visits' && <Visits s={s} send={send} />}
        {s.page === 'form' && <Form s={s} send={send} />}
        {s.page === 'done' && (
          <Done
            title={t(W[s.thanks])}
            back={t(W.back)}
            onBack={() => send({ type: 'go', page: 'doctors' })}
          />
        )}
      </div>
    </>
  );
}

function Doctors({ s, send }: Props) {
  const { t, lang } = useUi();
  const options = useOptions();
  return (
    <>
      <div class="bar">
        <h1>{t(PAGES.doctors)}</h1>
        <Select
          c="specialty"
          label={t(W.specialty)}
          value={s.specialty}
          placeholder=""
          options={options({ all: W.all, ...SPECIALTIES })}
          onChange={(id) => send({ type: 'specialty', id: id as ClinicState['specialty'] })}
        />
      </div>
      <div class="stack">
        {DOCTORS.filter((d) => s.specialty === 'all' || d.specialty === s.specialty).map((d) => (
          <article key={d.id} class="panel line">
            <div class="stack tight">
              <h2>{t(d.name)}</h2>
              <small>{t(SPECIALTIES[d.specialty])}</small>
              <small>{`${t(W.speaks)}: ${t(d.speaks)}`}</small>
              <small>{`${t(W.fee)}: ${money(d.fee, lang)}`}</small>
            </div>
            <div class="stack tight">
              <small>{t(W.soon)}</small>
              <div class="row start">
                {d.soon.map(([date, time]) => (
                  <Button
                    key={date}
                    c={`quick:${d.id}:${date}`}
                    onClick={() => send({ type: 'quick', doctor: d.id, date, time })}
                  >
                    {`${dateName(date, lang)}, ${time}`.replace(',', lang === 'ar' ? '،' : ',')}
                  </Button>
                ))}
              </div>
            </div>
            <Button
              c={`choose:${d.id}`}
              onClick={() => send({ type: 'choose', doctor: d.id, moving: null })}
            >
              {t(W.other)}
            </Button>
          </article>
        ))}
      </div>
    </>
  );
}

function Pick({ s, send }: Props) {
  const { t } = useUi();
  // The calendar must not offer anything before the dates in the list of doctors.
  const firstDay = doctor(s.doctor)
    .soon.map(([date]) => date)
    .sort()[0]!;
  return (
    <section class="stack">
      <h1>{`${t(W.pick)}: ${t(doctor(s.doctor).name)}`}</h1>
      <div class="split">
        <div class="panel">
          <Calendar
            c="day"
            month={s.month}
            first="2026-11"
            last="2027-02"
            value={s.date}
            isFree={(d) => d >= firstDay && weekday(d) < 5}
            onMonth={(month) => send({ type: 'month', month })}
            onPick={(date) => send({ type: 'date', date })}
          />
        </div>
        <div class="panel">
          {s.date ? (
            <Choice
              c="time"
              label={t(W.times)}
              value={s.time}
              options={TIMES.map((id) => ({ id, label: id }))}
              onChange={(time) => send({ type: 'time', time })}
            />
          ) : (
            <p>{t(W.first)}</p>
          )}
          <Button
            c="confirm"
            kind="main"
            disabled={!s.date || !s.time}
            onClick={() => send({ type: 'confirm' })}
          >
            {t(W.confirm)}
          </Button>
        </div>
      </div>
    </section>
  );
}

function Visits({ s, send }: Props) {
  const { t, lang } = useUi();
  return (
    <section class="stack">
      <h1>{t(PAGES.visits)}</h1>
      {s.record.visits.map((v) => (
        <article key={v.id} class="panel line">
          <div class="stack tight">
            <h2>{t(doctor(v.doctor).name)}</h2>
            <small>{t(SPECIALTIES[doctor(v.doctor).specialty])}</small>
          </div>
          <b>{`${dateName(v.date, lang)} · ${v.time}`}</b>
          {v.status === 'cancelled' ? (
            <small>{t(W.cancelled)}</small>
          ) : (
            <>
              <Button
                c={`move:${v.id}`}
                onClick={() => send({ type: 'choose', doctor: v.doctor, moving: v.id })}
              >
                {t(W.move)}
              </Button>
              <Button c={`cancel:${v.id}`} onClick={() => send({ type: 'cancel', id: v.id })}>
                {t(W.cancel)}
              </Button>
            </>
          )}
        </article>
      ))}
    </section>
  );
}

function Form({ s, send }: Props) {
  const { t } = useUi();
  const { allergies } = s.form;
  const flip = (id: Allergy) =>
    allergies.includes(id) ? allergies.filter((x) => x !== id) : [...allergies, id];
  return (
    <section class="narrow panel">
      <h1>{t(PAGES.form)}</h1>
      <Slider
        c="pain"
        label={t(W.pain)}
        value={s.form.pain}
        min={0}
        max={10}
        step={1}
        format={String}
        onChange={(pain) => send({ type: 'form', set: { pain } })}
      />
      <div class="field">
        <span>{t(W.allergies)}</span>
        {(Object.keys(ALLERGIES) as Allergy[]).map((id) => (
          <Check
            key={id}
            c={`allergy:${id}`}
            label={t(ALLERGIES[id])}
            on={allergies.includes(id)}
            onChange={() => send({ type: 'form', set: { allergies: flip(id) } })}
          />
        ))}
      </div>
      <Choice
        c="smoker"
        label={t(W.smoker)}
        value={s.form.smoker}
        options={[
          { id: 'yes', label: t(W.yes) },
          { id: 'no', label: t(W.no) },
        ]}
        onChange={(id) => send({ type: 'form', set: { smoker: id as 'yes' | 'no' } })}
      />
      <Button c="send-form" kind="main" onClick={() => send({ type: 'send-form' })}>
        {t(W.send)}
      </Button>
    </section>
  );
}
