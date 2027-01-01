"use client";

import { useState, type DragEvent } from "react";
import type { PersonView } from "@/lib/api/types";

/** O que está no espaço de foto de uma pessoa: nada, uma foto nova (pré-visualização) ou a foto de um vídeo anterior. */
export type SlotView = { kind: "photo"; url: string } | { kind: "reuse" } | null;

/**
 * "Quem entra no vídeo?": cada pessoa do vídeo do trend aparece com a sua cara (à esquerda) e, ao lado, o SEU espaço de
 * foto (à direita). Dê uma foto a cada pessoa que quer trocar; quem ficar sem foto fica como no vídeo original.
 * Com uma só pessoa o par cara -> foto fala por si (o texto do modo vem a seguir): o botão da foto tem de caber no primeiro ecrã do telemóvel.
 */
export function PersonPicker({
  people,
  max,
  slots,
  onFile,
  onClear,
  disabled,
}: {
  people: PersonView[];
  /** Quantas pessoas se podem trocar de uma vez (o motor do backend). */
  max: number;
  /** Por id da pessoa. */
  slots: Record<string, SlotView>;
  onFile: (personId: string, file: File | undefined) => void;
  onClear: (personId: string) => void;
  disabled?: boolean;
}) {
  const several = people.length > 1;
  const [over, setOver] = useState<string | null>(null);
  const filledCount = people.filter((p) => slots[p.id]).length;
  const full = filledCount >= max;

  function onDrop(e: DragEvent, id: string) {
    e.preventDefault();
    setOver(null);
    if (!disabled && !(full && !slots[id])) onFile(id, e.dataTransfer.files[0]);
  }

  return (
    <section className={several ? "people" : "people one"} aria-labelledby="passo-pessoa">
      <h3 id="passo-pessoa" className={several ? undefined : "sr-only"}>
        {several ? "Uma foto para cada pessoa" : "Quem é substituído"}
      </h3>
      {several && (
        <p className="small muted">
          {max >= people.length
            ? "Escolha a foto de quem entra no lugar de cada pessoa do vídeo. Quem ficar sem foto fica como no original. Precisa de pelo menos uma."
            : `Escolha a foto de quem entra no lugar de uma pessoa do vídeo (até ${max} de cada vez). Quem ficar sem foto fica como no original.`}
        </p>
      )}
      <ul className="people-list">
        {people.map((p) => {
          const slot = slots[p.id] ?? null;
          // Já escolheu o máximo que o motor troca de uma vez: os outros espaços esperam até tirar uma foto.
          const locked = !slot && full;
          return (
            <li key={p.id} className={`person${slot ? " on" : ""}`}>
              <div className="person-face">
                <PersonThumb person={p} />
                <span className="small">{p.label}</span>
              </div>
              <span className="person-arrow" aria-hidden="true">
                →
              </span>
              <div className="person-slot">
                {slot?.kind === "reuse" ? (
                  <span className="small">A usar a foto do vídeo anterior</span>
                ) : (
                  <label
                    className={`drop slot${over === p.id ? " over" : ""}${locked ? " locked" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setOver(p.id);
                    }}
                    onDragLeave={() => setOver(null)}
                    onDrop={(e) => onDrop(e, p.id)}
                  >
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                      disabled={disabled || locked}
                      aria-label={`Escolher a foto de quem entra no lugar de: ${p.label}`}
                      onChange={(e) => {
                        onFile(p.id, e.target.files?.[0]);
                        e.target.value = ""; // permite voltar a escolher o mesmo ficheiro depois de o tirar
                      }}
                    />
                    {slot?.kind === "photo" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={slot.url} alt={`Foto escolhida para: ${p.label}`} />
                    ) : (
                      <span className="drop-empty">
                        <span className="btn cta">+ Foto</span>
                      </span>
                    )}
                  </label>
                )}
                {slot ? (
                  <button type="button" className="link-btn" disabled={disabled} onClick={() => onClear(p.id)}>
                    {several ? "Tirar (fica como no original)" : "Tirar foto"}
                  </button>
                ) : several ? (
                  <span className="person-off small muted">{locked ? `Já escolheu ${max}: tire uma foto para trocar` : "Sem foto: fica como no original"}</span>
                ) : null}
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
