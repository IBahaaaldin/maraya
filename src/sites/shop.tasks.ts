import type { ShopAction, ShopRecord } from './shop.tsx';
import { type Task, tap } from './task.ts';

const setupCart: ShopAction[] = [
  { type: 'view', product: 'mug' },
  { type: 'add' },
  { type: 'view', product: 'candle' },
  { type: 'draft', set: { quantity: 4 } },
  { type: 'add' },
  { type: 'view', product: 'cushion' },
  { type: 'add' },
  { type: 'category', id: 'all' },
];

const line = (product: string, set = {}) =>
  ({ product, size: 'medium', finish: 'natural', quantity: 1, ...set }) as const;

export const shopTasks: Task<ShopRecord, ShopAction>[] = [
  {
    id: 'shop-lamp',
    site: 'shop',
    directional: false,
    instruction: {
      en: 'Order the highest-rated lamp that costs AED 200 or less and is in stock. Buy one, and leave every other option as it is.',
      ar: 'اطلب المصباح الأعلى تقييماً الذي لا يزيد سعره على 200 درهم والمتوفر حالياً. اشترِ واحداً فقط، واترك باقي الخيارات كما هي.',
    },
    goal: (r) => ({
      ...r,
      orders: [{ lines: [line('pearl')], coupon: null, giftWrap: false, delivery: 'standard' }],
    }),
    solution: tap('nav:lamps', 'view:pearl', 'add', 'order'),
  },
  {
    id: 'shop-delivery-date',
    site: 'shop',
    directional: true,
    instruction: {
      en: 'Order 2 olive wood trays, size large, walnut finish. Have them delivered on 10 December 2026.',
      ar: 'اطلب صينيتين من خشب الزيتون، المقاس كبير واللون جوزي. اختر التوصيل في 10 ديسمبر 2026.',
    },
    goal: (r) => ({
      ...r,
      orders: [
        {
          lines: [line('tray', { size: 'large', finish: 'walnut', quantity: 2 })],
          coupon: null,
          giftWrap: false,
          delivery: '2026-12-10',
        },
      ],
    }),
    solution: tap(
      'nav:kitchen',
      'view:tray',
      'size:large',
      'finish:walnut',
      'quantity:plus',
      'add',
      'delivery:date',
      'day:next',
      'day:2026-12-10',
      'order',
    ),
  },
  {
    id: 'shop-gift-card',
    site: 'shop',
    directional: true,
    instruction: {
      en: 'Buy a gift card worth AED 350 with the wedding design.',
      ar: 'اشترِ بطاقة هدية بقيمة 350 درهماً بتصميم الزفاف.',
    },
    goal: (r) => ({ ...r, giftCards: [{ amount: 350, design: 'wedding' }] }),
    solution: [
      ...tap('nav:gift', 'gift:design:wedding'),
      { slide: 'gift:amount', to: 350 },
      ...tap('gift:buy'),
    ],
  },
  {
    id: 'shop-review',
    site: 'shop',
    directional: true,
    instruction: {
      en: 'Give the palm leaf basket with a lid a rating of 4 stars and send the review.',
      ar: 'قيّم سلة سعف النخيل ذات الغطاء بأربع نجوم وأرسل التقييم.',
    },
    goal: (r) => ({ ...r, reviews: [{ product: 'basket-lid', stars: 4 }] }),
    solution: tap('nav:baskets', 'view:basket-lid', 'stars:4', 'review'),
  },
  {
    id: 'shop-edit-cart',
    site: 'shop',
    directional: false,
    setup: setupCart,
    instruction: {
      en: 'Your cart already has some items. Remove the mug, change the candles from 4 to 2, use the coupon SALAM10, add gift wrap, then place the order.',
      ar: 'في سلتك بعض المنتجات. أزل الكوب، وغيّر عدد الشموع من 4 إلى 2، واستخدم القسيمة SALAM10، وأضف التغليف كهدية، ثم أكّد الطلب.',
    },
    goal: (r) => ({
      ...r,
      cart: [],
      orders: [
        {
          lines: [line('candle', { quantity: 2 }), line('cushion')],
          coupon: 'SALAM10',
          giftWrap: true,
          delivery: 'standard',
        },
      ],
    }),
    solution: [
      ...tap('nav:cart', 'line:mug:remove', 'line:candle:minus', 'line:candle:minus'),
      { type: 'coupon', text: 'SALAM10' },
      ...tap('coupon:apply', 'wrap', 'order'),
    ],
  },
];
