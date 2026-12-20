"use client";

import type { ReactNode } from "react";
import type { PersonView } from "@/lib/api/types";
import { onRadioKeys } from "@/lib/radio-keys";

/**
 * "Quem entra no vídeo?": cada pessoa do vídeo do trend aparece com a sua cara (à esquerda) e, ao lado, o lugar da foto do
 * cliente (à direita). A pessoa escolhida mostra o espaço da foto (`children`); as outras ficam como no original.
 * Com uma só pessoa não há escolha: o par cara -> foto aparece já ligado.
 */
export function PersonPicker({
  people,
  selectedId,
  onSelect,
  disabled,
  children,
}: {
  people: PersonView[];
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
  /** O espaço da foto (o `<label className="drop slot">` do ecrã), mostrado ao lado da pessoa escolhida. */
  children: ReactNode;
}) {
  const single = people.length === 1;
  return (
    <section className="people" aria-labelledby="passo-pessoa">
      <h3 id="passo-pessoa">{single ? "Quem é substituído" : "Quem quer ser no vídeo?"}</h3>
      <p className="small muted">
        {single
          ? "A sua cara entra no lugar desta pessoa. O cenário e os movimentos ficam como no vídeo original."
          : "Escolha a pessoa do vídeo que passa a ser você. As outras ficam como no original."}
      </p>
      <ul className="people-list" role={single ? undefined : "radiogroup"} aria-labelledby={single ? undefined : "passo-pessoa"} onKeyDown={single ? undefined : onRadioKeys}>
        {people.map((p) => {
          const on = p.id === selectedId;
          return (
            <li key={p.id} className={`person${on ? " on" : ""}`}>
              {single ? (
                <div className="person-face">
                  <PersonThumb person={p} />
                  <span className="small">{p.label}</span>
                </div>
              ) : (
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  disabled={disabled}
                  className="person-face"
                  onClick={() => onSelect(p.id)}
                >
                  <PersonThumb person={p} />
                  <span className="small">{p.label}</span>
                </button>
              )}
              <span className="person-arrow" aria-hidden="true">
                →
              </span>
              <div className="person-slot">
                {on ? (
                  children
                ) : (
                  <span className="person-off small muted">
                    Fica como no original
                    <button type="button" className="link-btn" disabled={disabled} onClick={() => onSelect(p.id)}>
                      Ser esta pessoa
                    </button>
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PersonThumb({ person }: { person: PersonView }) {
  // O caminho vem da nossa base (validado lá: /pessoas/<nome>.jpg). Mesmo assim, só se desenha um caminho local deste site.
  const safe = /^\/pessoas\/[a-z0-9-]+\.jpg$/.test(person.thumbUrl) ? person.thumbUrl : null;
  return safe ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={safe} alt={`Pessoa do vídeo: ${person.label}`} width={96} height={96} loading="lazy" />
  ) : (
    <span className="person-ph" aria-hidden="true" />
  );
}
