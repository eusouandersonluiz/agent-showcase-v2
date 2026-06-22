const { test, expect } = require("@playwright/test");

async function installTrackEventSpy(page) {
  await page.evaluate(() => {
    const previousTrackEvent =
      typeof window.trackEvent === "function" ? window.trackEvent.bind(window) : null;
    window.__qaTrackedEvents = [];
    window.trackEvent = (eventName, payload = {}) => {
      window.__qaTrackedEvents.push({ eventName, payload });
      if (previousTrackEvent) {
        previousTrackEvent(eventName, payload);
      }
    };
  });
}

async function waitForTrackedEvent(page, eventName, timeoutMs = 2_500) {
  const pollIntervalMs = 100;
  const attempts = Math.ceil(timeoutMs / pollIntervalMs);

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const event = await page.evaluate((targetEventName) => {
      const events = window.__qaTrackedEvents || [];
      return events.find((entry) => entry.eventName === targetEventName) || null;
    }, eventName);

    if (event) {
      return event;
    }

    await page.waitForTimeout(pollIntervalMs);
  }

  return null;
}

async function getTrackedEvents(page, eventName) {
  return page.evaluate((targetEventName) => {
    const events = window.__qaTrackedEvents || [];
    if (!targetEventName) {
      return events;
    }
    return events.filter((entry) => entry.eventName === targetEventName);
  }, eventName || null);
}

async function getFeedbackText(page, timeoutMs = 2_000) {
  const pollIntervalMs = 100;
  const attempts = Math.ceil(timeoutMs / pollIntervalMs);

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const text = await page
      .locator("#leadFeedback")
      .textContent()
      .then((value) => (value || "").trim());

    if (text) {
      return text;
    }

    await page.waitForTimeout(pollIntervalMs);
  }

  return "";
}

test.describe("AND-28 E2E: fluxo 'Como contratar' + captura de e-mail", () => {
  test("happy path 'Como contratar' + evento cta_contratar_click", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("agents-grid")).toBeVisible();

    await installTrackEventSpy(page);

    const qaCta = page.getByTestId("agent-cta-qa");
    await qaCta.click();

    const ctaClickEvent = await waitForTrackedEvent(page, "cta_contratar_click");
    expect(ctaClickEvent).toBeTruthy();
    expect(ctaClickEvent.payload).toMatchObject({
      agentId: "qa"
    });

    const primaryCta = page.getByTestId("openclaw-primary-cta");
    await expect(primaryCta).toBeVisible();
    const primaryHref = await primaryCta.getAttribute("href");
    expect(primaryHref).toContain("openclaw");
    expect(primaryHref).toContain("agentId=qa");
    expect(primaryHref).toContain("origin=showcase");
    expect(primaryHref).toContain("returnUrl=");

    const [popup] = await Promise.all([page.waitForEvent("popup"), primaryCta.click()]);
    expect(popup).toBeTruthy();
    await popup.close();

    const openClawLeadEvent = await waitForTrackedEvent(page, "lead_submitted");
    expect(openClawLeadEvent).toBeTruthy();
    expect(openClawLeadEvent.payload).toMatchObject({
      origin: "openclaw",
      source: "como_contratar_section",
      agentId: "qa"
    });

    await page.goto("/?lead=submitted&origin=openclaw");
    await expect(page.getByTestId("lead-return-banner")).toBeVisible();
  });

  test("happy path captura de e-mail + evento lead_submitted", async ({ page }) => {
    await page.goto("/");
    const leadForm = page.getByTestId("footer-lead-form");
    await expect(leadForm).toBeVisible();

    const emailInput = page.locator("#leadEmail");
    const submitButton = leadForm.getByRole("button", { name: /receber contato/i });

    await installTrackEventSpy(page);

    await emailInput.fill("qa.and28@example.com");
    await submitButton.click();

    const feedbackText = await getFeedbackText(page, 2_500);
    expect(feedbackText).toMatch(/lead registrado|obrigad|sucesso|confirm/i);

    const trackedEvent = await waitForTrackedEvent(page, "lead_submitted");
    expect(trackedEvent).toBeTruthy();
    expect(trackedEvent.payload).toMatchObject({
      origin: "form_footer"
    });
  });

  test("e-mail inválido: mostra erro e não envia lead", async ({ page }) => {
    await page.goto("/");
    const leadForm = page.getByTestId("footer-lead-form");
    await expect(leadForm).toBeVisible();

    await installTrackEventSpy(page);

    await page.locator("#leadEmail").fill("invalido");
    await leadForm.getByRole("button", { name: /receber contato/i }).click();

    const emailValid = await page.$eval("#leadEmail", (element) => element.checkValidity());
    expect(emailValid).toBe(false);

    const feedbackText = await getFeedbackText(page, 2_000);
    expect(feedbackText).toMatch(/inválid|invalido|erro|corrija/i);

    const trackedLeadEvents = await getTrackedEvents(page, "lead_submitted");
    expect(trackedLeadEvents).toHaveLength(0);
  });
});
