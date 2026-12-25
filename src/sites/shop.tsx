/** Nakhla: a small home goods shop. */
import type { SiteLogic, Text } from './core.ts';
import { dateName, money, TODAY } from './core.ts';
import {
  Button,
  Calendar,
  Check,
  Choice,
  Field,
  Select,
  Slider,
  Stars,
  Stepper,
  useUi,
} from './ui.tsx';

type Category = 'lamps' | 'kitchen' | 'textiles' | 'baskets';

interface Product {
  id: string;
  name: Text;
  category: Category;
  price: number;
  rating: number;
  stock: boolean;
}

export const PRODUCTS: Product[] = [
  {
    id: 'dune',
    name: { en: 'Dune table lamp', ar: 'مصباح طاولة كثبان' },
    category: 'lamps',
    price: 180,
    rating: 4.4,
    stock: true,
  },
  {
    id: 'pearl',
    name: { en: 'Pearl desk lamp', ar: 'مصباح مكتب لؤلؤة' },
    category: 'lamps',
    price: 195,
    rating: 4.7,
    stock: true,
  },
  {
    id: 'falcon',
    name: { en: 'Falcon floor lamp', ar: 'مصباح أرضي صقر' },
    category: 'lamps',
    price: 420,
    rating: 4.9,
    stock: true,
  },
  {
    id: 'reed',
    name: { en: 'Reed bedside lamp', ar: 'مصباح سرير قصب' },
    category: 'lamps',
    price: 150,
    rating: 4.8,
    stock: false,
  },
  {
    id: 'tray',
    name: { en: 'Olive wood tray', ar: 'صينية خشب الزيتون' },
    category: 'kitchen',
    price: 140,
    rating: 4.6,
    stock: true,
  },
  {
    id: 'tray-round',
    name: { en: 'Round olive wood board', ar: 'لوح خشب زيتون دائري' },
    category: 'kitchen',
    price: 125,
    rating: 4.5,
    stock: true,
  },
  {
    id: 'mug',
    name: { en: 'Clay coffee mug', ar: 'كوب قهوة فخاري' },
    category: 'kitchen',
    price: 45,
    rating: 4.3,
    stock: true,
  },
  {
    id: 'throw',
    name: { en: 'Woven wool throw', ar: 'غطاء صوف منسوج' },
    category: 'textiles',
    price: 260,
    rating: 4.5,
    stock: true,
  },
  {
    id: 'cushion',
    name: { en: 'Sadu cushion', ar: 'وسادة سدو' },
    category: 'textiles',
    price: 95,
    rating: 4.7,
    stock: true,
  },
  {
    id: 'basket',
    name: { en: 'Palm leaf basket', ar: 'سلة سعف النخيل' },
    category: 'baskets',
    price: 110,
    rating: 4.6,
    stock: true,
  },
  {
    id: 'basket-lid',
    name: { en: 'Palm leaf basket with lid', ar: 'سلة سعف النخيل بغطاء' },
    category: 'baskets',
    price: 135,
    rating: 4.4,
    stock: true,
  },
  {
    id: 'candle',
    name: { en: 'Oud candle', ar: 'شمعة عود' },
    category: 'baskets',
    price: 70,
    rating: 4.2,
    stock: true,
  },
];

const product = (id: string) => PRODUCTS.find((p) => p.id === id)!;

const SIZES = {
  small: { en: 'Small', ar: 'صغير' },
  medium: { en: 'Medium', ar: 'وسط' },
  large: { en: 'Large', ar: 'كبير' },
};
const FINISHES = {
  natural: { en: 'Natural', ar: 'طبيعي' },
  walnut: { en: 'Walnut', ar: 'جوزي' },
  black: { en: 'Black', ar: 'أسود' },
};
const CARDS = {
  birthday: { en: 'Birthday', ar: 'عيد ميلاد' },
  wedding: { en: 'Wedding', ar: 'زفاف' },
  thanks: { en: 'Thank you', ar: 'شكراً' },
};

type Size = keyof typeof SIZES;
type Finish = keyof typeof FINISHES;
type CardDesign = keyof typeof CARDS;

interface Line {
  product: string;
  size: Size;
  finish: Finish;
  quantity: number;
}

/** What the shop's database would hold. Only this decides whether a task succeeded. */
export interface ShopRecord {
  cart: Line[];
  orders: { lines: Line[]; coupon: string | null; giftWrap: boolean; delivery: string }[];
  reviews: { product: string; stars: number }[];
  giftCards: { amount: number; design: CardDesign }[];
}

export interface ShopState {
  record: ShopRecord;
  page: 'list' | 'product' | 'cart' | 'gift' | 'done';
  category: Category | 'all';
  sort: 'featured' | 'price' | 'rating';
  product: string;
  draft: { size: Size; finish: Finish; quantity: number; stars: number };
  coupon: string;
  applied: string | null;
  badCoupon: boolean;
  giftWrap: boolean;
  delivery: 'standard' | 'date';
  date: string | null;
  month: string;
  gift: { amount: number; design: CardDesign };
  thanks: 'order' | 'gift' | 'review';
}

export type ShopAction =
  | { type: 'go'; page: ShopState['page'] }
  | { type: 'category'; id: ShopState['category'] }
  | { type: 'sort'; id: ShopState['sort'] }
  | { type: 'view'; product: string }
  | { type: 'draft'; set: Partial<ShopState['draft']> }
  | { type: 'add' }
  | { type: 'quantity'; index: number; value: number }
  | { type: 'remove'; index: number }
  | { type: 'coupon'; value: string }
  | { type: 'apply' }
  | { type: 'wrap' }
  | { type: 'delivery'; id: ShopState['delivery'] }
  | { type: 'month'; month: string }
  | { type: 'date'; date: string }
  | { type: 'order' }
  | { type: 'gift'; set: Partial<ShopState['gift']> }
  | { type: 'buy-gift' }
  | { type: 'review' };

const DRAFT: ShopState['draft'] = { size: 'medium', finish: 'natural', quantity: 1, stars: 0 };

export const shop: SiteLogic<ShopState, ShopAction> = {
  id: 'shop',
  initial: () => ({
    record: { cart: [], orders: [], reviews: [], giftCards: [] },
    page: 'list',
    category: 'all',
    sort: 'featured',
    product: 'dune',
    draft: DRAFT,
    coupon: '',
    applied: null,
    badCoupon: false,
    giftWrap: false,
    delivery: 'standard',
    date: null,
    month: TODAY.slice(0, 7),
    gift: { amount: 100, design: 'birthday' },
    thanks: 'order',
  }),
  reduce(s, a) {
    const record = (set: Partial<ShopRecord>) => ({ ...s.record, ...set });
    switch (a.type) {
      case 'go':
        return { ...s, page: a.page };
      case 'category':
        return { ...s, category: a.id, page: 'list' };
      case 'sort':
        return { ...s, sort: a.id };
      case 'view':
        return { ...s, page: 'product', product: a.product, draft: DRAFT };
      case 'draft':
        return { ...s, draft: { ...s.draft, ...a.set } };
      case 'add': {
        const { size, finish, quantity } = s.draft;
        const line = { product: s.product, size, finish, quantity };
        const { cart } = s.record;
        const same = (l: Line) => l.product === s.product && l.size === size && l.finish === finish;
        const next = cart.some(same)
          ? cart.map((l) => (same(l) ? { ...l, quantity: l.quantity + quantity } : l))
          : [...cart, line];
        return { ...s, page: 'cart', record: record({ cart: next }) };
      }
      case 'quantity':
        return {
          ...s,
          record: record({
            cart: s.record.cart.map((l, i) => (i === a.index ? { ...l, quantity: a.value } : l)),
          }),
        };
      case 'remove':
        return { ...s, record: record({ cart: s.record.cart.filter((_, i) => i !== a.index) }) };
      case 'coupon':
        return { ...s, coupon: a.value, badCoupon: false };
      case 'apply': {
        const ok = s.coupon.trim().toUpperCase() === 'SALAM10';
        return { ...s, applied: ok ? 'SALAM10' : null, badCoupon: !ok };
      }
      case 'wrap':
        return { ...s, giftWrap: !s.giftWrap };
      case 'delivery':
        return { ...s, delivery: a.id };
      case 'month':
        return { ...s, month: a.month };
      case 'date':
        return { ...s, date: a.date };
      case 'order': {
        if (!canOrder(s)) return s;
        const order = {
          lines: s.record.cart,
          coupon: s.applied,
          giftWrap: s.giftWrap,
          delivery: s.delivery === 'date' ? s.date! : 'standard',
        };
        return {
          ...s,
          page: 'done',
          thanks: 'order',
          record: record({ cart: [], orders: [...s.record.orders, order] }),
        };
      }
      case 'gift':
        return { ...s, gift: { ...s.gift, ...a.set } };
      case 'buy-gift':
        return {
          ...s,
          page: 'done',
          thanks: 'gift',
          record: record({ giftCards: [...s.record.giftCards, s.gift] }),
        };
      case 'review':
        if (!s.draft.stars) return s;
        return {
          ...s,
          page: 'done',
          thanks: 'review',
          record: record({
            reviews: [...s.record.reviews, { product: s.product, stars: s.draft.stars }],
          }),
        };
    }
  },
};

function canOrder(s: ShopState) {
  return s.record.cart.length > 0 && (s.delivery === 'standard' || s.date !== null);
}

const W = {
  all: { en: 'All', ar: 'الكل' },
  lamps: { en: 'Lamps', ar: 'مصابيح' },
  kitchen: { en: 'Kitchen', ar: 'المطبخ' },
  textiles: { en: 'Textiles', ar: 'منسوجات' },
  baskets: { en: 'Baskets and scent', ar: 'سلال وعطور' },
  gift: { en: 'Gift cards', ar: 'بطاقات الهدايا' },
  cart: { en: 'Cart', ar: 'السلة' },
  sort: { en: 'Sort by', ar: 'ترتيب حسب' },
  featured: { en: 'Featured', ar: 'المميزة' },
  price: { en: 'Price, low to high', ar: 'السعر من الأقل' },
  rating: { en: 'Rating, high to low', ar: 'التقييم من الأعلى' },
  view: { en: 'View', ar: 'عرض' },
  sold: { en: 'Sold out', ar: 'نفدت الكمية' },
  size: { en: 'Size', ar: 'المقاس' },
  finish: { en: 'Finish', ar: 'اللون' },
  quantity: { en: 'Quantity', ar: 'الكمية' },
  add: { en: 'Add to cart', ar: 'أضف إلى السلة' },
  rate: { en: 'Rate this product', ar: 'قيّم هذا المنتج' },
  sendReview: { en: 'Send review', ar: 'إرسال التقييم' },
  yourCart: { en: 'Your cart', ar: 'سلتك' },
  empty: { en: 'Your cart is empty.', ar: 'سلتك فارغة.' },
  remove: { en: 'Remove', ar: 'إزالة' },
  delivery: { en: 'Delivery', ar: 'التوصيل' },
  standard: { en: 'Standard', ar: 'عادي' },
  onDate: { en: 'On a chosen date', ar: 'في تاريخ محدد' },
  coupon: { en: 'Coupon code', ar: 'رمز القسيمة' },
  apply: { en: 'Apply', ar: 'تطبيق' },
  applied: { en: 'Coupon applied: 10% off', ar: 'تم تطبيق القسيمة: خصم 10%' },
  bad: { en: 'This code is not valid.', ar: 'هذا الرمز غير صالح.' },
  wrap: { en: 'Gift wrap', ar: 'تغليف كهدية' },
  total: { en: 'Total', ar: 'المجموع' },
  order: { en: 'Place order', ar: 'تأكيد الطلب' },
  amount: { en: 'Card value', ar: 'قيمة البطاقة' },
  design: { en: 'Design', ar: 'التصميم' },
  buyCard: { en: 'Buy gift card', ar: 'شراء البطاقة' },
  doneOrder: { en: 'Thank you. Your order is placed.', ar: 'شكراً لك. تم تأكيد طلبك.' },
  doneGift: { en: 'Your gift card is ready.', ar: 'بطاقة الهدية جاهزة.' },
  doneReview: { en: 'Thank you for your review.', ar: 'شكراً لتقييمك.' },
  back: { en: 'Back to the shop', ar: 'العودة إلى المتجر' },
} satisfies Record<string, Text>;

const CATEGORIES = ['all', 'lamps', 'kitchen', 'textiles', 'baskets'] as const;

/** Symmetrical on purpose, so that a picture looks the same in both layouts. */
function Picture({ category, id }: { category: Category; id: string }) {
  const shape = {
    lamps: <path d="M36 14h28l14 34H22zM47 48h6v32h-6zM32 80h36v6H32z" />,
    kitchen: <path d="M20 40h60v8c0 20-12 34-30 34S20 68 20 48z" />,
    textiles: <path d="M22 22h56v56H22zM22 36h56v5H22zM22 59h56v5H22z" fill-rule="evenodd" />,
    baskets: <path d="M18 42h64l-8 42H26zM30 38a20 20 0 0140 0h-6a14 14 0 00-28 0z" />,
  }[category];
  const tone = PRODUCTS.findIndex((p) => p.id === id) % 4;
  return (
    <svg class={`picture tone${tone}`} viewBox="0 0 100 100" aria-hidden="true">
      {shape}
    </svg>
  );
}

const pick = <K extends string>(names: Record<K, Text>, t: (x: Text) => string) =>
  (Object.keys(names) as K[]).map((id) => ({ id, label: t(names[id]) }));

export function ShopView({ s, send }: { s: ShopState; send(a: ShopAction): void }) {
  const { t, lang } = useUi();
  const count = s.record.cart.reduce((n, l) => n + l.quantity, 0);
  return (
    <>
      <div class="top">
        <strong class="brand">{t({ en: 'Nakhla', ar: 'نخلة' })}</strong>
        <nav>
          {CATEGORIES.map((id) => (
            <Button
              key={id}
              c={`nav:${id}`}
              kind="quiet"
              onClick={() => send({ type: 'category', id })}
            >
              {t(W[id])}
            </Button>
          ))}
          <Button c="nav:gift" kind="quiet" onClick={() => send({ type: 'go', page: 'gift' })}>
            {t(W.gift)}
          </Button>
        </nav>
        <Button c="nav:cart" onClick={() => send({ type: 'go', page: 'cart' })}>
          {`${t(W.cart)} (${count})`}
        </Button>
      </div>
      <div class="body">
        {s.page === 'list' && <List s={s} send={send} />}
        {s.page === 'product' && <Detail s={s} send={send} />}
        {s.page === 'cart' && <Cart s={s} send={send} />}
        {s.page === 'gift' && (
          <section class="narrow panel">
            <h1>{t(W.gift)}</h1>
            <Choice
              c="gift:design"
              label={t(W.design)}
              value={s.gift.design}
              options={pick(CARDS, t)}
              onChange={(id) => send({ type: 'gift', set: { design: id as CardDesign } })}
            />
            <Slider
              c="gift:amount"
              label={t(W.amount)}
              value={s.gift.amount}
              min={50}
              max={500}
              step={50}
              format={(v) => money(v, lang)}
              onChange={(amount) => send({ type: 'gift', set: { amount } })}
            />
            <Button c="gift:buy" kind="main" onClick={() => send({ type: 'buy-gift' })}>
              {t(W.buyCard)}
            </Button>
          </section>
        )}
        {s.page === 'done' && (
          <section class="narrow panel done">
            <h1>{t({ order: W.doneOrder, gift: W.doneGift, review: W.doneReview }[s.thanks])}</h1>
            <Button c="done:back" onClick={() => send({ type: 'category', id: 'all' })}>
              {t(W.back)}
            </Button>
          </section>
        )}
      </div>
    </>
  );
}

type Props = { s: ShopState; send(a: ShopAction): void };

function List({ s, send }: Props) {
  const { t, lang } = useUi();
  const shown = PRODUCTS.filter((p) => s.category === 'all' || p.category === s.category);
  if (s.sort === 'price') shown.sort((a, b) => a.price - b.price);
  if (s.sort === 'rating') shown.sort((a, b) => b.rating - a.rating);
  return (
    <>
      <div class="bar">
        <h1>{t(W[s.category])}</h1>
        <Select
          c="sort"
          label={t(W.sort)}
          value={s.sort}
          placeholder=""
          options={(['featured', 'price', 'rating'] as const).map((id) => ({
            id,
            label: t(W[id]),
          }))}
          onChange={(id) => send({ type: 'sort', id: id as ShopState['sort'] })}
        />
      </div>
      <div class="grid">
        {shown.map((p) => (
          <article key={p.id} class="card">
            <Picture category={p.category} id={p.id} />
            <h2>{t(p.name)}</h2>
            <div class="row">
              <b>{money(p.price, lang)}</b>
              <small>{`★ ${p.rating}`}</small>
            </div>
            <Button
              c={`view:${p.id}`}
              disabled={!p.stock}
              onClick={() => send({ type: 'view', product: p.id })}
            >
              {t(p.stock ? W.view : W.sold)}
            </Button>
          </article>
        ))}
      </div>
    </>
  );
}

function Detail({ s, send }: Props) {
  const { t, lang } = useUi();
  const p = product(s.product);
  return (
    <div class="split">
      <Picture category={p.category} id={p.id} />
      <section class="stack">
        <h1>{t(p.name)}</h1>
        <div class="row start">
          <b class="price">{money(p.price, lang)}</b>
          <small>{`★ ${p.rating}`}</small>
        </div>
        <Choice
          c="size"
          label={t(W.size)}
          value={s.draft.size}
          options={pick(SIZES, t)}
          onChange={(id) => send({ type: 'draft', set: { size: id as Size } })}
        />
        <Choice
          c="finish"
          label={t(W.finish)}
          value={s.draft.finish}
          options={pick(FINISHES, t)}
          onChange={(id) => send({ type: 'draft', set: { finish: id as Finish } })}
        />
        <Stepper
          c="quantity"
          label={t(W.quantity)}
          value={s.draft.quantity}
          min={1}
          max={9}
          onChange={(quantity) => send({ type: 'draft', set: { quantity } })}
        />
        <Button c="add" kind="main" onClick={() => send({ type: 'add' })}>
          {t(W.add)}
        </Button>
        <div class="panel">
          <Stars
            c="stars"
            label={t(W.rate)}
            value={s.draft.stars}
            onChange={(stars) => send({ type: 'draft', set: { stars } })}
          />
          <Button c="review" disabled={!s.draft.stars} onClick={() => send({ type: 'review' })}>
            {t(W.sendReview)}
          </Button>
        </div>
      </section>
    </div>
  );
}

function Cart({ s, send }: Props) {
  const { t, lang } = useUi();
  const { cart } = s.record;
  const sum = cart.reduce((n, l) => n + product(l.product).price * l.quantity, 0);
  return (
    <div class="split wide-start">
      <section class="stack">
        <h1>{t(W.yourCart)}</h1>
        {cart.length === 0 && <p>{t(W.empty)}</p>}
        {cart.map((l, i) => (
          <article key={`${l.product}-${l.size}-${l.finish}`} class="panel line">
            <Picture category={product(l.product).category} id={l.product} />
            <div class="stack tight">
              <h2>{t(product(l.product).name)}</h2>
              <small>{`${t(SIZES[l.size])} · ${t(FINISHES[l.finish])}`}</small>
              <b>{money(product(l.product).price * l.quantity, lang)}</b>
            </div>
            <Stepper
              c={`line:${l.product}`}
              label={t(W.quantity)}
              value={l.quantity}
              min={1}
              max={9}
              onChange={(value) => send({ type: 'quantity', index: i, value })}
            />
            <Button
              c={`line:${l.product}:remove`}
              kind="quiet"
              onClick={() => send({ type: 'remove', index: i })}
            >
              {t(W.remove)}
            </Button>
          </article>
        ))}
      </section>
      <section class="panel stack">
        <Choice
          c="delivery"
          label={t(W.delivery)}
          value={s.delivery}
          options={[
            { id: 'standard', label: t(W.standard) },
            { id: 'date', label: s.date ? dateName(s.date, lang) : t(W.onDate) },
          ]}
          onChange={(id) => send({ type: 'delivery', id: id as ShopState['delivery'] })}
        />
        {s.delivery === 'date' && (
          <Calendar
            c="day"
            month={s.month}
            first="2026-11"
            last="2027-01"
            value={s.date}
            isFree={(d) => d > TODAY}
            onMonth={(month) => send({ type: 'month', month })}
            onPick={(date) => send({ type: 'date', date })}
          />
        )}
        <div class="row end">
          <Field
            c="coupon"
            label={t(W.coupon)}
            value={s.coupon}
            onInput={(value) => send({ type: 'coupon', value })}
          />
          <Button c="coupon:apply" onClick={() => send({ type: 'apply' })}>
            {t(W.apply)}
          </Button>
        </div>
        {s.applied && <p class="good">{t(W.applied)}</p>}
        {s.badCoupon && <p class="bad">{t(W.bad)}</p>}
        <Check c="wrap" label={t(W.wrap)} on={s.giftWrap} onChange={() => send({ type: 'wrap' })} />
        <div class="row">
          <span>{t(W.total)}</span>
          <b class="price">{money(Math.round(sum * (s.applied ? 0.9 : 1)), lang)}</b>
        </div>
        <Button
          c="order"
          kind="main"
          disabled={!canOrder(s)}
          onClick={() => send({ type: 'order' })}
        >
          {t(W.order)}
        </Button>
      </section>
    </div>
  );
}
