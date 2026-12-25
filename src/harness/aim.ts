/** Asks a model to click named controls. If it misses here, its scores would say nothing. */
import type { Dir } from '../sites/core.ts';
import { controlAt, openStudio } from './browser.ts';
import { agentFor } from './models.ts';

const TARGETS = [
  { task: 'shop-lamp', control: 'nav:cart', words: 'Click "Cart".' },
  { task: 'shop-lamp', control: 'nav:gift', words: 'Click "Gift cards".' },
  { task: 'clinic-book', control: 'nav:visits', words: 'Click "My appointments".' },
  {
    task: 'clinic-book',
    control: 'quick:omar:2026-11-10',
    words: 'Click the button "10 November 2026, 10:00".',
  },
  { task: 'gov-fines', control: 'nav:parking', words: 'Click "Parking permit" in the top bar.' },
  { task: 'bank-send', control: 'nav:payments', words: 'Click "Card payments".' },
];

export async function checkAim(model: string) {
  const studio = await openStudio();
  let hits = 0;
  try {
    for (const dir of ['ltr', 'rtl'] satisfies Dir[]) {
      for (const { task, control, words } of TARGETS) {
        const page = await studio.open(task, { lang: 'en', dir });
        const shot = (await page.screenshot({ type: 'png' })).toString('base64');
        const { call, invalid } = await agentFor(model, words).begin(words, shot);
        const box = (await page.locator(`[data-c="${control}"]`).boundingBox())!;
        const middle = [box.x + box.width / 2, box.y + box.height / 2].map(Math.round);
        const hit = call?.name === 'click' && (await controlAt(page, call.x, call.y)) === control;
        if (hit) hits++;
        const answer = call ? JSON.stringify(call) : (invalid ?? 'no action');
        console.log(`${hit ? 'hit ' : 'MISS'}  ${dir}  ${words}  ${answer}, middle ${middle}`);
        await page.context().close();
      }
    }
  } finally {
    await studio.close();
  }
  console.log(`${hits} of ${TARGETS.length * 2} hit.`);
}
