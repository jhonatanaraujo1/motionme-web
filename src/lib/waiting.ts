/**
 * O que se diz a quem tem um vídeo à espera de vaga. As 24 horas são o prazo do servidor (GenerationService.MAX_WAIT_HOURS).
 * Regra do fundador (28/12/2026): nunca dizer o motivo interno nem o nome de fornecedores.
 */
export function waitingNotice(byEmail: boolean): string[] {
  return [
    "Temos mais pedidos do que conseguimos fazer agora. O seu vídeo vai demorar mais do que o habitual.",
    byEmail ? "Avisamos por email quando estiver pronto." : "Aparece aqui quando estiver pronto.",
    "Se não ficar feito em 24 horas, devolvemos as moedas.",
  ];
}
