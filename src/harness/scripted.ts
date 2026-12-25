/** A player that knows the answers. It shows that every task can be done in every version. */
import type { Page } from 'playwright';
import type { Move } from '../sites/task.ts';

export async function play(page: Page, moves: Move[]) {
  for (const move of moves) {
    const id = 'tap' in move ? move.tap : 'slide' in move ? move.slide : move.type;
    const control = page.locator(`[data-c="${id}"]`);
    await control.scrollIntoViewIfNeeded();
    const box = (await control.boundingBox())!;
    let x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if ('slide' in move) {
      const read = async (name: string) => Number(await control.getAttribute(`aria-value${name}`));
      const [min, max] = [await read('min'), await read('max')];
      const part = (move.to - min) / (max - min);
      const rtl = await control.evaluate((el) => getComputedStyle(el).direction === 'rtl');
      x = box.x + box.width * (rtl ? 1 - part : part);
    }
    await page.mouse.click(x, y);
    if ('text' in move) await page.keyboard.type(move.text);
  }
}
