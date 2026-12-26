/** Draws a page into a picture inside the browser. The page is copied into an SVG and painted. */
import { VIEWPORT } from '../sites/core.ts';

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** The rules of a page with its fonts written into them, because a picture cannot load files. */
export async function stylesOf(doc: Document): Promise<string> {
  const rules: string[] = [];
  for (const sheet of doc.styleSheets) {
    for (const rule of sheet.cssRules) {
      let text = rule.cssText;
      // Only the letters the sites use. The other fonts would make every picture slower.
      if (/^@font-face/.test(text) && !/U\+(20-7E|60C)\b/i.test(text)) continue;
      for (const [whole, file] of text.matchAll(/url\("?([^")]+)"?\)/g)) {
        if (file!.startsWith('data:')) continue;
        const response = await fetch(new URL(file!, sheet.href ?? doc.baseURI));
        text = text.replace(whole, `url("${await asDataUrl(await response.blob())}")`);
      }
      rules.push(text);
    }
  }
  return rules.join('\n').replaceAll(':focus-visible', '[data-focus]');
}

/** The part of the page in view, as a PNG in base64. */
export async function takePicture(view: Window, styles: string): Promise<string> {
  const { width, height } = VIEWPORT;
  const doc = view.document;
  const copy = doc.body.cloneNode(true) as HTMLElement;
  for (const script of copy.querySelectorAll('script')) script.remove();
  const fields = doc.body.querySelectorAll('input');
  copy.querySelectorAll('input').forEach((field, i) => {
    field.setAttribute('value', fields[i]!.value);
  });
  const active = doc.activeElement;
  if (active && active !== doc.body && active.matches(':focus-visible, input')) {
    const place = [...doc.body.querySelectorAll('*:not(script)')].indexOf(active);
    copy.querySelectorAll('*')[place]?.setAttribute('data-focus', '');
  }
  const style = doc.createElement('style');
  style.textContent = styles;
  copy.prepend(style);
  copy.style.cssText = `margin:0;width:${width}px;height:${doc.body.scrollHeight}px`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject x="0" y="${-Math.round(view.scrollY)}" width="${width}" height="${doc.documentElement.scrollHeight}">` +
    `${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, width, height);
  pen.drawImage(image, 0, 0);
  return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
}
