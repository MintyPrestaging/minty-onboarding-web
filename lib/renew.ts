/**
 * Onboarding's token renewed before it runs out (2026-12-25; the wizard relaunched through
 * accounts-api on a lapsed token): `@minty/shared/renew` over this tab's sessionStorage
 * (lib/wizardSession.ts). Before every call that carries the token (lib/onboardingFetch.ts) and
 * every 30 s while the wizard is open (components/ui/TokenRenewalHost.tsx). accounts-api renews an
 * onboarding token only from this app and only while the Minty sign-in is open; a refusal changes
 * nothing and the call's own 401 decides.
 *
 * The wizard keeps its own copy of the token in state and writes it back to this tab on every
 * change, so a renewal is announced (`TOKEN_RENEWED_EVENT`, `useRenewedToken`) for that copy to
 * follow; until it does, `successorOf` turns the old token on a call into the fresh one.
 */

import { useEffect } from "react";

import { createTokenRenewal } from "@minty/shared/renew";

import { FLASK_BASE } from "@/lib/flaskBase";
import { readTabToken, writeTabToken } from "@/lib/wizardSession";

export const TOKEN_RENEWED_EVENT = "minty:onboarding-token-renewed";

/** Each renewed token's fresh one, for a call that still carries the old. */
const successors = new Map<string, string>();

const renewal = createTokenRenewal({
  accountsApiUrl: FLASK_BASE,
  getToken: () => readTabToken() || null,
  setToken: (fresh, previous) => {
    successors.set(previous, fresh);
    writeTabToken(fresh);
    window.dispatchEvent(new CustomEvent<string>(TOKEN_RENEWED_EVENT, { detail: fresh }));
  },
});

export const renewSoon = renewal.renewSoon;
export const startTokenRenewal = renewal.start;

/** The newest token renewed from `token`, or `token` itself. */
export function successorOf(token: string): string {
  let current = token;
  for (let hops = 0; hops < 10 && successors.has(current); hops += 1) {
    current = successors.get(current)!;
  }
  return current;
}

/** The wizard's copy of the token follows each renewal. */
export function useRenewedToken(onFresh: (fresh: string) => void): void {
  useEffect(() => {
    const listener = (event: Event) => {
      const fresh = (event as CustomEvent<string>).detail;
      if (typeof fresh === "string" && fresh) onFresh(fresh);
    };
    window.addEventListener(TOKEN_RENEWED_EVENT, listener);
    return () => window.removeEventListener(TOKEN_RENEWED_EVENT, listener);
  }, [onFresh]);
}

/** Tests only: forget a renewal in flight and the renewed tokens. */
export function _resetRenewForTests(): void {
  renewal.reset();
  successors.clear();
}
