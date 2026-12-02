import { test, expect, type Page } from "@playwright/test";

type LoggedRequest = { method: string; url: string; body: string | null };

const setupRoutes = async (
  page: Page,
  requests: LoggedRequest[],
  lookupRows: unknown[] = [],
) => {
  await page.route("**/rest/v1/**", async (route) => {
    const request = route.request();
    const url = request.url();
    requests.push({ method: request.method(), url, body: request.postData() });

    if (url.includes("/rpc/lookup_rsvp_by_name")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(lookupRows),
      });
    }
    if (url.includes("/rpc/create_rsvp_entry")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    }
    if (url.includes("/rpc/update_rsvp_entry_v2")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: "true" });
    }
    if (url.includes("/rpc/")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: "true" });
    }
    if (request.method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    }
    return route.fulfill({ status: 201, contentType: "application/json", body: "[]" });
  });
};

const gate = (page: Page) => page.getByRole("dialog").last();

const openFreshGate = async (page: Page) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.removeItem("forever-pass-checkin-v1");
    localStorage.removeItem("forever-pass-guide-shown-v1");
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Buka", exact: true }).first().click();
  await expect(gate(page).getByPlaceholder("Nama anda / keluarga")).toBeVisible();
};

const wishField = (page: Page) =>
  gate(page).locator('textarea[placeholder="Tinggalkan ucapan untuk pengantin..."]').first();

const forceSubmit = async (page: Page) => {
  await gate(page)
    .locator("form")
    .evaluate((form) => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
};

const seedExistingRsvp = async (page: Page, wishes: string) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate((wishesValue) => {
    localStorage.setItem(
      "forever-pass-checkin-v1",
      JSON.stringify({
        id: "11111111-1111-4111-8111-111111111199",
        name: "E2E Guest",
        attendance: "Attending",
        pax: 1,
        wishes: wishesValue,
        at: new Date().toISOString(),
      }),
    );
    localStorage.setItem("forever-pass-guide-shown-v1", "shown");
  }, wishes);
};

test("RSVP baru tanpa ucapan disekat", async ({ page }) => {
  const requests: LoggedRequest[] = [];
  await setupRoutes(page, requests);
  await openFreshGate(page);

  await gate(page).getByPlaceholder("Nama anda / keluarga").fill("E2E No Wish");
  await forceSubmit(page);

  await expect(gate(page).getByText(/Sila tinggalkan ucapan/i)).toBeVisible();
  expect(
    requests.filter(
      (request) =>
        request.method === "POST" &&
        (request.url.includes("/wishes") || request.url.includes("/rsvp_entries")),
    ),
  ).toHaveLength(0);
});

test("RSVP baru dengan ucapan dihantar melalui RPC", async ({ page }) => {
  const requests: LoggedRequest[] = [];
  await setupRoutes(page, requests);
  await openFreshGate(page);

  await gate(page).getByPlaceholder("Nama anda / keluarga").fill("E2E With Wish");
  await wishField(page).fill("Semoga bahagia sehingga Jannah.");
  await gate(page).getByRole("button", { name: /Hantar RSVP/i }).click();

  await expect(gate(page).getByText("Terima kasih", { exact: false })).toBeVisible({
    timeout: 10_000,
  });

  const rpc = requests.find((request) => request.url.includes("/rpc/create_rsvp_entry"));
  expect(rpc).toBeTruthy();
  expect(rpc?.body).toContain("p_wishes");
  expect(rpc?.body).toContain("Semoga bahagia");
});

test("Edit rekod lama tanpa ucapan wajib diisi", async ({ page }) => {
  const requests: LoggedRequest[] = [];
  await setupRoutes(page, requests);
  await seedExistingRsvp(page, "");

  await page.goto("/?open=rsvp", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Buka", exact: true }).first().click();
  await page.getByRole("button", { name: /Kemaskini RSVP/i }).first().click();

  await expect(wishField(page)).toBeVisible();
  await expect(wishField(page)).toHaveValue("");

  await forceSubmit(page);
  await expect(gate(page).getByText(/Sila (tinggalkan|lengkapkan) ucapan/i)).toBeVisible();
  expect(requests.filter((request) => request.url.includes("/rpc/update_rsvp_entry_v2"))).toHaveLength(0);

  await wishField(page).fill("Ucapan dipulihkan melalui E2E.");
  await gate(page).getByRole("button", { name: /Simpan perubahan/i }).click();

  await expect(gate(page).getByText("RSVP dikemaskini", { exact: false })).toBeVisible({
    timeout: 10_000,
  });
  expect(requests.some((request) => request.url.includes("/rpc/update_rsvp_entry_v2"))).toBe(true);
});

test("Edit rekod sedia ada kekal sync dengan wish", async ({ page }) => {
  const requests: LoggedRequest[] = [];
  await setupRoutes(page, requests);
  await seedExistingRsvp(page, "Ucapan asal yang cukup panjang.");

  await page.goto("/?open=rsvp", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Buka", exact: true }).first().click();
  await page.getByRole("button", { name: /Kemaskini RSVP/i }).first().click();

  await expect(wishField(page)).toHaveValue("Ucapan asal yang cukup panjang.");
  await wishField(page).fill("Ucapan dikemaskini melalui E2E.");
  await gate(page).getByRole("button", { name: /Simpan perubahan/i }).click();

  await expect(gate(page).getByText("RSVP dikemaskini", { exact: false })).toBeVisible({
    timeout: 10_000,
  });

  const rpc = requests.find((request) => request.url.includes("/rpc/update_rsvp_entry_v2"));
  expect(rpc).toBeTruthy();
  expect(rpc?.body).toContain("Ucapan dikemaskini melalui E2E.");
});

const existingRow = {
  id: "22222222-2222-4222-8222-222222222299",
  name: "E2E Cross Device",
  attendance: "Attending",
  pax: 2,
  wishes: "Ucapan asal dari peranti lain.",
  created_at: new Date().toISOString(),
};

test("RSVP merentas peranti menawarkan kemaskini rekod sedia ada", async ({ page }) => {
  const requests: LoggedRequest[] = [];
  await setupRoutes(page, requests, [existingRow]);
  page.on("dialog", (dialog) => void dialog.accept());
  await openFreshGate(page);

  await gate(page).getByPlaceholder("Nama anda / keluarga").fill("E2E Cross Device");
  await wishField(page).fill("Ucapan dari peranti baru.");
  await gate(page).getByRole("button", { name: /Hantar RSVP/i }).click();

  await expect(gate(page).getByText("Terima kasih", { exact: false })).toBeVisible({
    timeout: 10_000,
  });

  const update = requests.find((request) => request.url.includes("/rpc/update_rsvp_entry_v2"));
  expect(update?.body).toContain(existingRow.id);
  expect(requests.some((request) => request.url.includes("/rpc/create_rsvp_entry"))).toBe(false);
});

test("Tolak cadangan dedupe → RSVP baru dicipta", async ({ page }) => {
  const requests: LoggedRequest[] = [];
  await setupRoutes(page, requests, [existingRow]);
  page.on("dialog", (dialog) => void dialog.dismiss());
  await openFreshGate(page);

  await gate(page).getByPlaceholder("Nama anda / keluarga").fill("Orang Lain");
  await wishField(page).fill("Ucapan untuk RSVP baru.");
  await gate(page).getByRole("button", { name: /Hantar RSVP/i }).click();

  await expect(gate(page).getByText("Terima kasih", { exact: false })).toBeVisible({
    timeout: 10_000,
  });

  expect(requests.some((request) => request.url.includes("/rpc/create_rsvp_entry"))).toBe(true);
  expect(requests.some((request) => request.url.includes("/rpc/update_rsvp_entry_v2"))).toBe(
    false,
  );
});
