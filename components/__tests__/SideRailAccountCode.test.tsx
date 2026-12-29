// Petty Cash Settings' side rail ticks Account Code only when the Petty Cash account is saved
// (prestaging run-through, 2026-12-24, Onboarding (d)). A company that kept its books in Minty,
// went past Account Code, then switched to Xero had its accounts emptied by the API
// (onboarding-api ed8513d), but the rail still ticked Account Code: the tick followed how far the
// person had been, not what is saved.
//
// The whole wizard is mounted with fetch stubbed, as StepListsReload.test.tsx does.

import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDraftsForTests } from "@minty/shared/drafts";

import OnboardingApp from "../OnboardingApp";
import { ToastProvider } from "../Toast";
import { TAB_ENTITY_KEY, TAB_TOKEN_KEY } from "../../lib/wizardSession";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const ENTITY = "5718bbf3-0000-4000-8000-000000000001";
const b64url = (v: unknown) =>
  btoa(JSON.stringify(v)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const TOKEN = `${b64url({ alg: "HS256" })}.${b64url({
  user_id: "u-1",
  entity_id: ENTITY,
  scope: "onboarding",
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.sig`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// A Xero company resumed on Contact Setup (7), past Account Code (6).
const STATE = {
  entity_id: ENTITY,
  entity: {
    name: "Xero Company of Friends",
    country: "US",
    currency: "cur-usd",
    phone: "",
    email: "",
  },
  modules: ["PETTY_CASH"],
  saved_step: 7,
  current_step: 7,
  max_reached: 7,
  invites: [],
  xero: { connected: true, org: "Demo Company (US)", last_connected_on: "2026-12-29" },
  accounting: {
    mode: "xero",
    business_type: "retail",
    uses_sales_cash: true,
    business_answered: true,
    sells_cash: true,
    sells_electronic: false,
    sells_delivery: false,
    sales_chosen: true,
  },
  sales_methods: { electronic: [], delivery: [] },
  opening_skipped: true,
};

const BANK = [{ id: "x-bank-1", label: "090 · Business Bank Account" }];

const accountCodes = (pettycash: string | null) => ({
  connected: true,
  bank_accounts: BANK,
  cash_sale_accounts: [],
  director_accounts: [],
  discrepancy_accounts: [],
  expense_codes: [],
  selected_codes: [],
  default_all: true,
  mapping_defaults: {
    pettycash,
    deposit: null,
    addition: null,
    director: null,
    cash_sale: null,
    discrepancy: null,
  },
  contacts: [],
  contact_defaults: { director: null, cash_sale: null, discrepancy: null },
});

let pettycash: string | null;

beforeEach(() => {
  resetDraftsForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.sessionStorage.setItem(TAB_TOKEN_KEY, TOKEN);
  window.sessionStorage.setItem(TAB_ENTITY_KEY, ENTITY);
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const path = new URL(url, "http://x").pathname;
      if (path === "/api/onboarding/state") return json(STATE);
      if (path === "/api/onboarding/account-codes") return json(accountCodes(pettycash));
      if (path === "/api/onboarding/server-time") return json({ today: "2026-12-29" });
      return json({});
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function mount() {
  return render(
    <ToastProvider>
      <OnboardingApp />
    </ToastProvider>,
  );
}

const railItem = async (label: string) => {
  const rail = await screen.findByRole("complementary", { name: "Petty Cash sub-steps" });
  const item = Array.from(rail.querySelectorAll("button.pc-side-item")).find(
    (b) => b.querySelector(".substep-label")?.textContent === label,
  );
  if (!item) throw new Error(`no side-rail item "${label}"`);
  return item as HTMLButtonElement;
};

describe("the side rail's Account Code tick", () => {
  it("is not ticked when the Petty Cash account is not saved (emptied by a switch to Xero)", async () => {
    pettycash = null;
    mount();
    // Sales was passed and stays ticked; the answer for Account Code has arrived.
    await waitFor(async () => expect(await railItem("Sales")).toHaveClass("done"));
    await waitFor(() =>
      expect(screen.queryByText(/account codes did not load/)).not.toBeInTheDocument(),
    );
    await waitFor(async () => expect(await railItem("Account Code")).not.toHaveClass("done"));
    // Still reachable: the person can go back and choose the accounts.
    expect(await railItem("Account Code")).not.toBeDisabled();
  });

  it("is ticked when the Petty Cash account is saved", async () => {
    pettycash = "x-bank-1";
    mount();
    await waitFor(async () => expect(await railItem("Account Code")).toHaveClass("done"));
  });
});
