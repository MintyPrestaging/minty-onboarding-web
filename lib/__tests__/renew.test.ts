// Onboarding renews its 30-minute token before it runs out (lib/renew.ts over @minty/shared/renew,
// 2026-12-25; the wizard relaunched through accounts-api on a lapsed token): a call carrying a
// token in its last six minutes renews it first and goes out with the fresh one; the fresh token is
// kept in this tab and announced, so the wizard's own copy follows; a refusal changes nothing.

import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FLASK_BASE } from "@/lib/flaskBase";
import { onboardingFetch } from "@/lib/onboardingFetch";
import { _resetRenewForTests, useRenewedToken } from "@/lib/renew";
import { readTabToken, writeTabToken } from "@/lib/wizardSession";

const b64 = (o: unknown) =>
  btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const token = (secondsLeft: number, tag = "old") =>
  `${b64({ alg: "HS256" })}.${b64({ exp: Math.floor(Date.now() / 1000) + secondsLeft, scope: "onboarding", tag })}.sig`;
const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const RENEW = `${FLASK_BASE}/api/handoff/renew`;
const API = "http://localhost:8030/api/onboarding/state";
const fetchMock = vi.fn<typeof fetch>();
const bearerOf = (i: number) =>
  new Headers(fetchMock.mock.calls[i][1]?.headers).get("Authorization");

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  window.sessionStorage.clear();
  _resetRenewForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a call carrying a token in its last minutes", () => {
  it("renews it first, goes out with the fresh one and keeps it in this tab", async () => {
    const old = token(120);
    const fresh = token(1800, "fresh");
    writeTabToken(old);
    fetchMock.mockImplementation(async (input) =>
      String(input) === RENEW ? answer(200, { token: fresh }) : answer(200, { ok: true }),
    );

    await onboardingFetch(API, { headers: { Authorization: `Bearer ${old}` } });

    expect(String(fetchMock.mock.calls[0][0])).toBe(RENEW);
    expect(bearerOf(0)).toBe(`Bearer ${old}`);
    expect(bearerOf(1)).toBe(`Bearer ${fresh}`);
    expect(readTabToken()).toBe(fresh);
  });

  it("a later call still carrying the old token (the wizard's copy) goes out with the fresh one", async () => {
    const old = token(120);
    const fresh = token(1800, "fresh");
    writeTabToken(old);
    fetchMock.mockImplementation(async (input) =>
      String(input) === RENEW ? answer(200, { token: fresh }) : answer(200, { ok: true }),
    );
    await onboardingFetch(API, { headers: { Authorization: `Bearer ${old}` } });

    await onboardingFetch(API, { headers: { Authorization: `Bearer ${old}` } });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(bearerOf(2)).toBe(`Bearer ${fresh}`);
  });

  it("a refused renewal changes nothing: the call goes out with the old token", async () => {
    const old = token(120);
    writeTabToken(old);
    fetchMock.mockImplementation(async (input) =>
      String(input) === RENEW ? answer(403, { error: "no" }) : answer(200, { ok: true }),
    );

    await onboardingFetch(API, { headers: { Authorization: `Bearer ${old}` } });

    expect(bearerOf(1)).toBe(`Bearer ${old}`);
    expect(readTabToken()).toBe(old);
  });

  it("a call without a token asks nothing of accounts-api", async () => {
    writeTabToken(token(120));
    fetchMock.mockResolvedValue(answer(200, { ok: true }));

    await onboardingFetch("http://localhost:8030/api/onboarding/server-time");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("useRenewedToken", () => {
  it("hands the wizard the fresh token when it is renewed", async () => {
    const old = token(120);
    const fresh = token(1800, "fresh");
    writeTabToken(old);
    fetchMock.mockImplementation(async (input) =>
      String(input) === RENEW ? answer(200, { token: fresh }) : answer(200, { ok: true }),
    );
    const onFresh = vi.fn();
    renderHook(() => useRenewedToken(onFresh));

    await onboardingFetch(API, { headers: { Authorization: `Bearer ${old}` } });

    expect(onFresh).toHaveBeenCalledWith(fresh);
  });
});
