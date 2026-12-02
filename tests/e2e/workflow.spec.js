import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { fixture } from "../support/pdf-fixture.js";
const credentials = {
  production: "production@smartquote.local",
  manager: "manager@smartquote.local",
};
async function signIn(page, role) {
  await page.getByLabel("Email address", { exact: true }).fill(credentials[role]);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.SMARTQUOTE_BOOTSTRAP_PASSWORD || "");
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
}
test("English default, Spanish persistence and responsive access screen", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Sign in to SmartQuote" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await page.getByRole("combobox", { name: "Language", exact: true }).click();
  await page.getByRole("option", { name: "Español", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Inicia sesión en SmartQuote" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "es-419");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
// US09/E3: login y cierre de sesión reales, sin interceptar respuestas.
test("@live US09 E3 — IAM login authenticates a production account through the local API", async ({
  page,
}) => {
  test.skip(
    process.env.SMARTQUOTE_E2E_AUTH !== "1" ||
      !process.env.SMARTQUOTE_BOOTSTRAP_PASSWORD,
    "Requires a local API with bootstrapped IAM accounts and SMARTQUOTE_BOOTSTRAP_PASSWORD",
  );
  await page.goto("/");
  await signIn(page, "production");
  await expect(
    page.getByRole("button", { name: "New request", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in to SmartQuote" }),
  ).toBeVisible();
});
// US08/E3, US11/E3: recuperación del documento guardado al recargar.
test("@live US08 E3 US11 E3 — manager can reopen a stored comparison and order without a browser-stored run ID", async ({ page }) => {
  test.skip(
    process.env.SMARTQUOTE_E2E_READONLY !== "1" ||
      !process.env.SMARTQUOTE_BOOTSTRAP_PASSWORD ||
      !process.env.SMARTQUOTE_E2E_REQUEST_ID,
    "Requires an existing local request with a simulation and order",
  );
  await page.goto("/");
  await signIn(page, "manager");
  await page.goto(`/#/requests/${process.env.SMARTQUOTE_E2E_REQUEST_ID}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("tab", { name: "History", exact: true }).click();
  await expect(page.getByText("Saved comparisons")).toBeVisible();
  await page.getByRole("tab", { name: "Purchase order", exact: true }).click();
  await expect(page.locator(".order-document")).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Purchase order", exact: true }).click();
  await expect(page.locator(".order-document")).toBeVisible();
});
// US02-US08/US10/US11: vistas Vue y endpoints reales, extracción Stub explícita.
test("@live US02 US03 US04 US05 US06 US07 US08 US10 US11 — production creates a request and manager completes the purchasing workflow against the real API", async ({
  page,
}) => {
  test.skip(
    process.env.SMARTQUOTE_E2E_REAL !== "1" ||
      !process.env.SMARTQUOTE_BOOTSTRAP_PASSWORD ||
      process.env.SMARTQUOTE_E2E_STUB !== "1",
    "Requires a local Stub AI backend, bootstrapped IAM accounts and SMARTQUOTE_BOOTSTRAP_PASSWORD",
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await signIn(page, "production");
  await page.getByRole("button", { name: "New request", exact: true }).click();
  const description = "Browser integration " + Date.now();
  await page
    .getByLabel("Required date", { exact: true })
    .fill(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  await page.getByLabel("Description", { exact: true }).fill(description);
  await page.getByLabel("Unit", { exact: true }).first().fill("unit");
  await page
    .getByLabel("Requirement name", { exact: true })
    .fill("documentReference");
  await page.getByRole("combobox", { name: "Operator", exact: true }).click();
  await page.getByRole("option", { name: "Contains", exact: true }).click();
  await page.getByLabel("Expected value", { exact: true }).fill("a");
  await page
    .getByRole("button", { name: "Submit request", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: description, exact: true, level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Refresh", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signIn(page, "manager");
  await page
    .getByRole("button", { name: "Open " + description, exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: description, exact: true, level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start collecting quotations", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start evaluation", exact: true })).toBeDisabled();
  await page.getByRole("tab", { name: /Quotations/ }).click();
  await page.getByRole("button", { name: "Upload quotations", exact: true }).click();
  const upload = page.getByRole("dialog", { name: "Upload quotations", exact: true });
  const pdfs = [];
  for (const supplier of ["Browser supplier A", "Browser supplier B"]) {
    const pdf = fixture(supplier);
    pdfs.push({
      name: pdf.name,
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.arrayBuffer()),
    });
  }
  await upload.getByLabel("Select PDF files", { exact: true }).setInputFiles(pdfs);
  await upload.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(upload.getByText("2 / 2 files processed")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const supplier of ["Browser supplier A", "Browser supplier B"]) {
    await page.getByRole("row").filter({ hasText: `${supplier}.pdf` })
      .getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Local Demo Supplier", exact: true })).toBeVisible();
    await page
      .getByLabel("I reviewed the extracted fields and line mappings.", {
        exact: true,
      })
      .check();
    await page
      .getByRole("button", { name: "Verify quotation", exact: true })
      .click();
    await expect(
      page.getByText("Quotation verified.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Refresh", exact: true }),
    ).toBeEnabled();
  }
  await expect(page.getByRole("button", { name: "Start evaluation", exact: true })).toHaveCount(0);

  // US18: the Stub adapter produces the same supplier for both PDFs.
  const requestUrl = page.url();
  await page.getByRole("link", { name: /Supplier enablement/ }).click();
  const supplier = page.getByRole("row").filter({ hasText: "00000000000" });
  await expect(supplier).toBeVisible();
  // The HTTP integration suite may already have enabled it in this test database.
  if (await supplier.getByText("Pending", { exact: true }).count()) {
    await supplier.getByRole("button", { name: "Local Demo Supplier", exact: true }).click();
    await page.getByLabel("Reason", { exact: true }).fill("Verified browser-test supplier");
    await page.getByRole("button", { name: "Enable supplier", exact: true }).click();
  }
  await expect(supplier.getByText("Enabled", { exact: true })).toBeVisible();
  await page.goto(requestUrl);

  await page.getByRole("tab", { name: "Comparison", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Run comparison", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Run comparison", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Local Demo Supplier", exact: true }).first(),
  ).toBeVisible();
  mkdirSync(".local", { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: ".local/vue-comparison-desktop.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Review purchase order", exact: true })
    .click();
  await page
    .getByLabel("Delivery destination", { exact: true })
    .fill("Test warehouse");
  await page
    .getByLabel("Delivery conditions", { exact: true })
    .fill("Receiving hours 8-16");
  await page
    .getByLabel("I reviewed the quotation and authorize this purchase order.", {
      exact: true,
    })
    .check();
  await expect(page.getByText("No budget configured", { exact: true })).toBeVisible();
  const approve = page.getByRole("button", { name: "Approve and generate order", exact: true });
  await expect(approve).toBeEnabled();
  const [orderResponse] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === "POST" && /\/purchase-orders$/.test(new URL(response.url()).pathname)),
    approve.click(),
  ]);
  expect(orderResponse.status()).toBe(201);
  const approved = await orderResponse.json();
  await expect(
    page.getByRole("button", { name: "Print order", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Ordered", { exact: true }).first()).toBeVisible();
  const document = page.locator(".order-document");
  await expect(document).toContainText(approved.orderNumber);
  await expect(document).toContainText(approved.supplierBusinessName);
  await expect(document).toContainText(approved.supplierTaxIdentifier);
  await expect(document).toContainText(approved.deliveryDestination);
  await expect(document).toContainText(approved.deliveryConditions);
  await expect(document).toContainText(approved.currency);
  const pdf = await page.pdf({ path: ".local/order-approved.pdf", format: "A4", printBackground: true });
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  expect(pdf.length).toBeGreaterThan(1000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: ".local/vue-order-narrow-web.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(errors).toEqual([]);
});
