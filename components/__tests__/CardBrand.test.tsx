// components/CardBrand -- the network mark. Visa, Mastercard, American Express and JCB are drawn with
// the network's own artwork (public/card-brands, SOURCES.md says where each came from); every
// other brand and every wallet keeps the fallback, the name in its colour, in its two fits:
// `tile` (the picker chip's look) and `mark` (the field cropped away, flush right). minty-web's
// copy of the component has the same artwork table and the same files; its tests compare the
// two, and these cases mirror its own.

import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import CardBrand from "../CardBrand";

const svgOf = (ui: ReactElement) => render(ui).container.querySelector("svg")!;
const box = (svg: SVGSVGElement) => svg.getAttribute("viewBox")!.split(" ").map(Number);
const imgsOf = (ui: ReactElement) =>
  Array.from(render(ui).container.querySelectorAll("img")).map((i) => ({
    src: i.getAttribute("src"),
    alt: i.getAttribute("alt"),
    mark: i.getAttribute("data-mark"),
  }));

describe("CardBrand: the networks' own artwork", () => {
  it.each([
    ["visa", "visa.svg", "visa-dark.svg"],
    ["mastercard", "mastercard.svg", null],
    ["master_card", "mastercard.svg", null],
    ["amex", "amex.svg", null],
    ["american_express", "amex.svg", null],
    ["jcb", "jcb.gif", null],
    ["unionpay", "unionpay.png", null],
    ["union_pay", "unionpay.png", null],
    ["discover", "discover.jpg", null],
    ["diners", "diners.jpg", null],
    ["diners_club", "diners.jpg", null],
  ])("%s draws /card-brands/%s, unaltered, as a picture", (brand, light, dark) => {
    const imgs = imgsOf(<CardBrand brand={brand} />);
    expect(imgs[0]).toEqual({ src: `/card-brands/${light}`, alt: "", mark: "light" });
    if (dark) expect(imgs[1]).toEqual({ src: `/card-brands/${dark}`, alt: "", mark: "dark" });
    expect(imgs).toHaveLength(dark ? 2 : 1);
  });

  it("keeps a light-only network's chip white in Dark; the others follow the theme", () => {
    const chip = (brand: string) =>
      render(<CardBrand brand={brand} />).container.firstElementChild!;
    expect(chip("jcb")).toHaveClass("pm-brand");
    expect(chip("amex")).toHaveAttribute("data-chip", "theme");
    expect(chip("jcb")).toHaveAttribute("data-chip", "white");
    expect(chip("visa")).toHaveAttribute("data-chip", "theme");
    expect(chip("mastercard")).toHaveAttribute("data-chip", "theme");
    expect(chip("discover")).toHaveAttribute("data-chip", "white");
    expect(chip("unionpay")).toHaveAttribute("data-chip", "theme");
    expect(chip("eftpos_au")).toHaveAttribute("data-chip", "theme");
  });
});

describe("CardBrand: the fallback", () => {
  it("draws on the card-shaped field by default, as the picker chip does", () => {
    const svg = svgOf(<CardBrand brand="cartes_bancaires" />);
    expect(svg).toHaveAttribute("viewBox", "0 0 46 30");
    expect(svg).toHaveAttribute("width", "46");
    expect(svg).toHaveAttribute("height", "30");
    expect(svg).not.toHaveAttribute("preserveAspectRatio");
  });

  it("crops a wordmark to its own width and its capitals, flush right", () => {
    const svg = svgOf(<CardBrand brand="paypal" label="Apple Pay" fit="mark" />);
    const [x, y, w, h] = box(svg);
    expect(x).toBeCloseTo(23 - 38 / 2);
    expect(w).toBe(38);
    expect([y, h]).toEqual([10, 10.5]);
    expect(svg).toHaveAttribute("preserveAspectRatio", "xMaxYMid meet");
    expect(Number(svg.getAttribute("width"))).toBe(w);
    expect(Number(svg.getAttribute("height"))).toBe(h);
  });

  it("never crops narrower than a four-letter mark, so a short one is not drawn huge", () => {
    const [x, , w] = box(svgOf(<CardBrand brand="cartes_bancaires" fit="mark" />));
    expect(w).toBeCloseTo(24.8);
    expect(x + w).toBeCloseTo(23 + 14 / 2); // the crop ends where "CB" does
  });

  it("brands with no artwork keep their name in colour", () => {
    for (const [brand, text] of [
      ["cartes_bancaires", "CB"],
      ["eftpos_au", "EFTPOS"],
    ]) {
      expect(svgOf(<CardBrand brand={brand} />).querySelector("text")).toHaveTextContent(text);
    }
  });

  it("an unknown brand or a wallet still gets a readable mark from its label", () => {
    const { container } = render(
      <CardBrand brand="link" label="Link" className="sub-pay-mark" fit="mark" />,
    );
    expect(container.querySelector("text")).toHaveTextContent("LINK");
    expect(container.firstElementChild).toHaveClass("sub-pay-mark");
    const wallet = render(<CardBrand brand={null} label="Apple Pay" />).container;
    expect(wallet.querySelector("text")).toHaveTextContent("APPLE PAY");
    expect(wallet.querySelector("img")).toBeNull();
  });
});
