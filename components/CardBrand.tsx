/**
 * The brand mark on a saved-card row, in its chip (`.pm-brand`).
 *
 * THE NETWORKS' OWN ARTWORK (returned 2026-12-21): Visa, Mastercard, American Express, JCB,
 * UnionPay, Discover and Diners Club are drawn from each network's official file in
 * `public/card-brands`, unaltered - never recoloured, cropped or redrawn; `SOURCES.md` beside
 * them says where each came from and what its rules are (UnionPay's PNG is converted from
 * its own vector file, nothing cropped or recoloured - the user, 2026-12-25). A file is placed as a picture
 * (`<img>`), the way the networks ask for it, so it is drawn exactly as supplied. An artwork that
 * reads on dark is drawn on the dark chip in Dark; one that needs a white ground keeps a white
 * chip.
 *
 * THE FALLBACK for everything else: the network's NAME in its own colour. Stripe returns brands
 * we have no artwork for (`cartes_bancaires`, `eftpos_au`, and whatever ships next), and a
 * wallet (Link, Apple Pay) is no card network at all. Every one of those gets a readable mark
 * from the label the server already derived, rather than a blank space where the other rows
 * have one.
 *
 * minty-web's `features/subscription/components/CardBrand.tsx` is the same component: the same
 * artwork table (its test compares the two), the same files, the same fallback. A card must look
 * the same in both.
 */

import type { ReactNode } from "react";

/* The networks drawn from their own artwork (`public/card-brands/SOURCES.md`). `dark` is the file
   for a dark background - the same file where one mark serves both (Mastercard's symbol; Amex's
   Blue Box, its white inside the box only; UnionPay's transparent mark - the user, 2026-12-25); absent where the artwork
   needs a white ground (JCB's GIF and its white edge; the Discover and Diners JPGs, white behind the mark), so the
   chip stays white in Dark. Keyed by the normalised brand id. */
const OFFICIAL: Record<string, { light: string; dark?: string }> = {
  visa: { light: "visa.svg", dark: "visa-dark.svg" },
  mastercard: { light: "mastercard.svg", dark: "mastercard.svg" },
  master_card: { light: "mastercard.svg", dark: "mastercard.svg" },
  amex: { light: "amex.svg", dark: "amex.svg" },
  american_express: { light: "amex.svg", dark: "amex.svg" },
  jcb: { light: "jcb.gif" },
  unionpay: { light: "unionpay.png", dark: "unionpay.png" },
  union_pay: { light: "unionpay.png", dark: "unionpay.png" },
  discover: { light: "discover.jpg" },
  diners: { light: "diners.jpg" },
  diners_club: { light: "diners.jpg" },
};

/* Each network's own colour, used for the fallback's wordmark. Anything absent falls through to
   the neutral ink below — a grey chip is a fine answer for a brand we cannot name a colour for,
   and inventing one would be a guess presented as a fact. */
const BRAND_INK: Record<string, string> = {
  eftpos_au: "#0F7A6E",
  cartes_bancaires: "#153E7B",
};

/* Long names in a 46px chip. The wordmark is what identifies the card, so it is shortened
   rather than shrunk to illegibility or clipped. */
const SHORT: Record<string, string> = {
  cartes_bancaires: "CB",
  eftpos_au: "EFTPOS",
};

/**
 * @param {?string} brand Stripe's `card.brand` — 'visa', 'mastercard', … or null for a
 *                        wallet, which has no card object to take a brand from.
 * @param {?string} label the server's `brand_label` ('Visa', 'Apple Pay'), used as the
 *                        chip text when `brand` has no artwork and as the accessible name.
 * @param {string} className where the mark is DRESSED. Every saved card wears the chip
 *                        (`pm-brand`, the default) - the card picker and the subscription
 *                        summary alike (the user, 2026-11-25).
 * @param {'tile'|'mark'} fit for the fallback only. `tile` (the default): the mark in the
 *                        middle of a card-shaped 46x30 field, as the chip wants it. `mark`:
 *                        that field cropped away, flush right. A network's artwork is never
 *                        cropped: it fills the chip as supplied.
 */
type CardBrandProps = {
  /** Stripe's brand id (`visa`, `american_express`, ...). Any casing or separator. */
  brand?: string | null;
  /** Display name, when Minty already has a nicer one than the id. */
  label?: string | null;
  className?: string;
  fit?: "tile" | "mark";
};

/* A wordmark's capitals, y 10-20.5 (in Inter and in the system fallback). */
const CAPS = { y: 10, h: 10.5 };
/* The narrowest wordmark crop: a four-letter one's. A two-letter mark ("CB") cropped to itself
   would be drawn as tall as the chip. */
const MIN_CROP = 4 * 6.2;

export default function CardBrand({
  brand,
  label,
  className = "pm-brand",
  fit = "tile",
}: CardBrandProps) {
  const key = (brand || "").toLowerCase().replace(/[\s-]/g, "_");
  const name = label || (brand ? brand.replace(/_/g, " ") : "Card");
  const mark = fit === "mark";
  const art = OFFICIAL[key];
  // Under artwork for light backgrounds only, the chip stays white in Dark.
  const white = Boolean(art && !art.dark);
  // A cropped mark's own width and height go on the <svg> too: they are its intrinsic
  // ratio, which is what `height: auto` in the CSS sizes it by.
  const cropped = (x: number, y: number, w: number, h: number) =>
    ({
      viewBox: `${x} ${y} ${w} ${h}`,
      width: w,
      height: h,
      preserveAspectRatio: "xMaxYMid meet",
    }) as const;

  // The chip is decoration beside a row that already says "Visa ending in 4121" in words.
  // Announcing the brand a second time is noise in a screen reader, so the mark is hidden
  // from the accessibility tree rather than labelled.
  const shell = (children: ReactNode) => (
    <span
      className={className}
      aria-hidden="true"
      title={name}
      data-chip={white ? "white" : "theme"}
      style={white ? { background: "#ffffff" } : undefined}
    >
      {children}
    </span>
  );

  if (art) {
    // Two files only where they differ: the light one hides in Dark and the dark one shows
    // (`.card-mark` in globals.css).
    const swap = art.dark !== undefined && art.dark !== art.light;
    return shell(
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed, local SVG drawn exactly as the network supplied it */}
        <img
          src={`/card-brands/${art.light}`}
          alt=""
          draggable={false}
          data-mark="light"
          className={swap ? "card-mark card-mark-light" : "card-mark"}
        />
        {swap && (
          // eslint-disable-next-line @next/next/no-img-element -- as above
          <img
            src={`/card-brands/${art.dark}`}
            alt=""
            draggable={false}
            data-mark="dark"
            className="card-mark card-mark-dark"
          />
        )}
      </>,
    );
  }

  const ink = BRAND_INK[key] || "#4A4D4B";
  const text = SHORT[key] || name.toUpperCase();
  // Shrinks to fit rather than overflowing the chip — `textLength` with `spacingAndGlyphs`
  // is the only way to hold an unknown-length wordmark inside a fixed box without measuring
  // text in JavaScript.
  const length = Math.min(38, Math.max(14, text.length * 6.2));
  // Cropped to the wordmark, flush right; visible overflow keeps an italic's slant.
  const crop = Math.max(length, MIN_CROP);
  const frame = mark
    ? { ...cropped(23 + length / 2 - crop, CAPS.y, crop, CAPS.h), overflow: "visible" }
    : { viewBox: "0 0 46 30", width: 46, height: 30 };

  return shell(
    <svg {...frame} role="presentation">
      <text
        x="23"
        y="15"
        textAnchor="middle"
        dominantBaseline="central"
        fill={ink}
        textLength={length}
        lengthAdjust="spacingAndGlyphs"
        fontSize="11"
        fontWeight="800"
        letterSpacing="0.02em"
        fontFamily="Inter, system-ui, sans-serif"
      >
        {text}
      </text>
    </svg>,
  );
}
