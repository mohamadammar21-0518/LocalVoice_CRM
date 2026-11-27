import { test, expect } from '@playwright/test';

test('ambiguous contacts require selection; discard writes nothing; confirmation saves only to selected contact', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByPlaceholder('Username', { exact: true }).fill(process.env.LOCAL_ADMIN_USERNAME!);
  await page.getByPlaceholder('Password', { exact: true }).fill(process.env.LOCAL_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Enter your workspace' }).click();
  await expect(page.getByRole('button', { name: 'Voice', exact: true })).toBeVisible();
  const suffix = Date.now().toString(36);
  const lastName = `Acceptance${suffix}`;
  const ids: number[] = [];
  const rpc = async (name: string, input: unknown) => {
    const response = await page.request.post(`/api/trpc/${name}`, { data: { json: input } });
    expect(response.ok()).toBeTruthy();
    return (await response.json()).result.data.json;
  };
  const notes = async (id: number) => {
    const response = await page.request.get(`/api/trpc/interactions.list?input=${encodeURIComponent(JSON.stringify({ json: { contactId: id } }))}`);
    expect(response.ok()).toBeTruthy();
    return (await response.json()).result.data.json;
  };
  try {
    for (const company of ['Acceptance Alpha', 'Acceptance Beta']) {
      const contact = await rpc('contacts.create', { firstName: 'Jordan', lastName, company }); ids.push(contact.id);
    }
    await page.getByRole('button', { name: 'Voice', exact: true }).click();
    const transcript = page.getByRole('textbox', { name: 'Transcript', exact: true });
    const request = `Add a note for Jordan ${lastName} that the acceptance budget is approved.`;
    await transcript.fill(request);
    await page.getByRole('button', { name: 'Get CRM answer', exact: true }).click();
    const confirm = page.getByRole('button', { name: 'Confirm and save', exact: true });
    await expect(confirm).toBeVisible();
    await expect(confirm).toBeDisabled();
    expect(await notes(ids[0])).toHaveLength(0); expect(await notes(ids[1])).toHaveLength(0);
    await page.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect(confirm).toHaveCount(0);
    expect(await notes(ids[0])).toHaveLength(0); expect(await notes(ids[1])).toHaveLength(0);
    await transcript.fill(request);
    await page.getByRole('button', { name: 'Get CRM answer', exact: true }).click();
    await expect(confirm).toBeVisible();
    const selectors = page.locator('.proposal-card').getByLabel('Choose the action contact');
    for (const selector of await selectors.all()) await selector.selectOption(String(ids[1]));
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(page.getByText('Saved to CRM', { exact: true })).toBeVisible();
    expect(await notes(ids[0])).toHaveLength(0);
    expect(await notes(ids[1])).toHaveLength(1);
  } finally {
    for (const id of ids) await rpc('contacts.delete', { id });
  }
});
