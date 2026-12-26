import { MARK } from "@/lib/brand-mark";

/** Símbolo da marca na cor do texto. Decorativo: o nome vai sempre escrito ao lado. */
export function BrandMark() {
  return (
    <svg className="mark" viewBox={MARK.viewBox} aria-hidden="true" focusable="false">
      <path d={MARK.body} fill="none" stroke="currentColor" strokeWidth={MARK.stroke} strokeLinecap="round" />
      <circle {...MARK.head} fill="currentColor" />
    </svg>
  );
}
