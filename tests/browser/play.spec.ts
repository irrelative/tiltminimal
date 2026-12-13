import { test, expect } from '@playwright/test';
test('select, launch, flip, pause and retry a recorded shot', async ({
  page,
  isMobile,
}, info) => {
  await page.goto('/');
  await page
    .getByRole('link', { name: 'Play Classic Table', exact: true })
    .click();
  const canvas = page.locator('#game');
  await expect(
    page.getByText('Ready to launch', { exact: true }),
  ).toBeVisible();
  const shot = await canvas.screenshot({ path: info.outputPath('launch.png') });
  await page.reload();
  await expect(
    page.getByText('Ready to launch', { exact: true }),
  ).toBeVisible();
  expect((await canvas.screenshot()).equals(shot)).toBe(true);
  await page.locator('.launch-guidance').click();
  await page.locator('.settings-panel summary').click();
  await page.locator('#debug-overlay').check();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [{ x: box.x + x * box.width, y: box.y + y * box.height }],
    });
  if (isMobile) {
    await touch('touchStart', 0.86, 0.3);
    await touch('touchMove', 0.86, 0.6);
  } else await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(850);
  if (isMobile) await touch('touchEnd');
  else await page.keyboard.up('ArrowUp');
  await expect(page.locator('#play-debug-status')).toContainText('playing');
  for (const side of ['Left', 'Right']) {
    if (isMobile)
      await touch('touchStart', side === 'Left' ? 0.18 : 0.82, 0.82);
    else await page.keyboard.down('Arrow' + side);
    await expect(page.locator('#debug-events')).toContainText(
      'flipper-pressed',
    );
    if (isMobile) await touch('touchEnd');
    else await page.keyboard.up('Arrow' + side);
  }
  await page.locator('.play-pause').click();
  await expect(page.locator('.play-pause')).toHaveText('Resume');
  await page.getByText('Practice / Share replay').click();
  await page.getByLabel('Shot goal').selectOption('survive');
  await page.getByText('Practice shot', { exact: true }).click();
  await page.getByText('Restart shot').click();
  await expect(page.locator('.replay-live')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('.play-pause').click();
  await expect(page.locator('.play-pause')).toHaveText('Pause');
  await page.reload();
  await expect(page.locator('.play-pause')).toHaveText('Resume');
  await page.locator('.play-pause').click();
  await expect(page.locator('.play-pause')).toHaveText('Pause');
  await page.goto('/');
  await page.locator('.replay-demo-link').click();
  await page.getByText('Try this shot').click();
  await page.getByText('Retry again').click();
  await expect(page.locator('.replay-live')).toBeVisible();
});

test('daily games start fresh with separate scores and no reset', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.daily-link').click();
  await expect(page.locator('#high-score-title')).toContainText('Daily top 5');
  await expect(page.locator('#play-reset-ball')).toBeHidden();
  await expect(page.locator('#debug-overlay')).toBeDisabled();
  await expect(page.locator('.play-pause')).toHaveText('Pause');
});
