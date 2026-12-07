import { expect, test } from '@playwright/test';

async function shipPosition(page) {
  return page.locator('canvas').evaluate(canvas => {
    const top = Math.floor(canvas.height * .75);
    const image = canvas.getContext('2d').getImageData(0, top, canvas.width, canvas.height - top);
    let totalX = 0;
    let count = 0;
    for (let i = 0; i < image.data.length; i += 4) {
      const [red, green, blue] = image.data.subarray(i, i + 3);
      if (green > 175 && green - red > 42 && green - blue > -13) {
        totalX += (i / 4) % canvas.width;
        count++;
      }
    }
    return count ? totalX / count / canvas.width : 0;
  });
}

test('loads under a project subpath, starts, moves, pauses and resumes', async ({ page, context, isMobile }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.addInitScript(() => localStorage.setItem('neon-air-wing.best', '220'));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '霓虹空翼' })).toBeVisible();
  await expect(page.locator('#best')).toHaveText('000220');
  const noHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth === innerWidth);
  expect(noHorizontalOverflow).toBe(true);

  await page.getByRole('button', { name: '开始飞行' }).click();
  await expect(page.locator('#status')).toHaveText('飞行中');
  await expect.poll(() => shipPosition(page)).toBeGreaterThan(.45);

  if (isMobile) {
    const box = await page.locator('canvas').boundingBox();
    const cdp = await context.newCDPSession(page);
    const x = Math.round(box.x + box.width * .32);
    const y = Math.round(box.y + box.height * .83);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + Math.round(box.width * .25), y }] });
    await expect.poll(() => shipPosition(page)).toBeGreaterThan(.66);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.getByRole('button', { name: '暂停' }).tap();
  } else {
    await page.keyboard.down('ArrowRight');
    await expect.poll(() => shipPosition(page)).toBeGreaterThan(.64);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Escape');
  }

  await expect(page.getByRole('heading', { name: '飞行暂停' })).toBeVisible();
  await page.getByRole('button', { name: '继续飞行' }).click();
  await expect(page.locator('#status')).toHaveText('飞行中');
  expect(errors).toEqual([]);
});

test('sound toggle responds to a user gesture', async ({ page }) => {
  await page.goto('./');
  const sound = page.getByRole('button', { name: '音效 关' });
  await sound.click();
  await expect(page.getByRole('button', { name: '音效 开' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '音效 开' }).click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});
