import { test, expect } from "@playwright/test";

test("template dictation reviews create, update and delete through the real local planner", async ({ page }) => {
  test.skip(process.env.E2E_MODEL !== "true", "Requires the local model and a disposable database");
  test.setTimeout(240_000);
  await page.goto("/");
  await page.getByPlaceholder("Username", { exact: true }).fill(process.env.LOCAL_ADMIN_USERNAME!);
  await page.getByPlaceholder("Password", { exact: true }).fill(process.env.LOCAL_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Enter your workspace" }).click();
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  const name = `Voice acceptance ${Date.now()}`;
  const created = await page.request.post("/api/trpc/studio.create", { data: { json: { name, description: "Synthetic voice acceptance", objects: [{ key: "people", label: "Person", plural: "People", fields: [{ key: "name", label: "Name", type: "text", required: true }, { key: "company", label: "Company", type: "text", required: false }] }] } } });
  expect(created.ok()).toBeTruthy();
  const data = (await created.json()).result.data.json;
  const id = typeof data === "string" ? data : data.id;
  expect(id).toBeTruthy();
  // Fixture is created outside React Query; reload its cached workspace list.
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  await page.getByRole("button", { name: "Voice", exact: true }).click();
  await page.getByText(/CRM template commands/).click();
  await page.getByRole("combobox", { name: /^Workspace/ }).selectOption(id);
  await page.getByRole("combobox", { name: /^Object/ }).selectOption("people");
  const transcript = page.getByRole("textbox", { name: "Transcript", exact: true });
  const records = async () => {
    const res = await page.request.get(`/api/trpc/studio.records?input=${encodeURIComponent(JSON.stringify({ json: { workspaceId: id, object: "people", search: "" } }))}`);
    expect(res.ok()).toBeTruthy(); return (await res.json()).result.data.json.records;
  };
  await transcript.fill("Create a person with name Nova Test and company Example Labs.");
  await page.getByRole("button", { name: "Get CRM answer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Confirm change", exact: true })).toBeVisible({ timeout: 60_000 });
  expect(await records()).toHaveLength(0);
  await page.getByRole("button", { name: "Confirm change", exact: true }).click();
  await expect.poll(async () => (await records()).length).toBe(1);
  await transcript.fill("Update the person Nova Test company to New Labs.");
  await page.getByRole("button", { name: "Get CRM answer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Confirm change", exact: true })).toBeVisible({ timeout: 60_000 });
  expect((await records())[0].values.company).toBe("Example Labs");
  await page.getByRole("button", { name: "Confirm change", exact: true }).click();
  await expect.poll(async () => (await records())[0].values.company).toBe("New Labs");
  await transcript.fill("Delete the person Nova Test.");
  await page.getByRole("button", { name: "Get CRM answer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Confirm delete", exact: true })).toBeVisible({ timeout: 60_000 });
  expect(await records()).toHaveLength(1);
  await page.getByRole("button", { name: "Confirm delete", exact: true }).click();
  await expect.poll(async () => (await records()).length).toBe(0);
});
