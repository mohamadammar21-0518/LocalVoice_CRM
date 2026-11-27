import { test, expect } from "@playwright/test";

test("browser login, contact editing, cancel/confirm deletion and logout", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("Username", { exact: true }).fill(process.env.LOCAL_ADMIN_USERNAME ?? "admin");
  await page.getByPlaceholder("Password", { exact: true }).fill(process.env.LOCAL_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Enter your workspace" }).click();
  await page.getByRole("button", { name: "Contacts", exact: true }).click();
  await page.getByRole("button", { name: "New contact", exact: true }).click();
  const lastName = `Fixture${Date.now()}`;
  await page.getByPlaceholder("First name", { exact: true }).fill("Browser");
  await page.getByPlaceholder("Last name", { exact: true }).fill(lastName);
  await page.getByRole("button", { name: "Create contact", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(`Browser ${lastName}`) }).click();
  await page.getByRole("button", { name: "Edit contact", exact: true }).click();
  await page.getByPlaceholder("Company", { exact: true }).fill("Disposable browser acceptance");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator(".contact-drawer")).toContainText("Disposable browser acceptance");
  await page.getByRole("button", { name: "Delete contact", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".contact-drawer")).toContainText(lastName);
  await page.getByRole("button", { name: "Delete contact", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete contact", exact: true }).click();
  await expect(page.getByRole("button", { name: new RegExp(`Browser ${lastName}`) })).toHaveCount(0);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Test permission denied", "NotAllowedError"); };
  });
  await page.getByRole("button", { name: "Voice", exact: true }).click();
  await page.getByRole("button", { name: "Start recording", exact: true }).click();
  await expect(page.getByText("Microphone access is unavailable. Check browser permission and use HTTPS or localhost.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start recording", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Sign out", exact: true }).last().click();
  await expect(page.getByPlaceholder("Username", { exact: true })).toBeVisible();
  expect((await page.request.get("/api/trpc/contacts.list")).status()).toBe(401);
});
