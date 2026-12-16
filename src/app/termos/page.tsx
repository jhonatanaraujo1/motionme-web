import type { Metadata } from "next";
import { LegalLayout } from "@/components/LegalLayout";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Termos e Condições" };

export default function Terms() {
  return (
    <LegalLayout title="Termos e Condições" updated="16 de dezembro de 2026">
      <h2>1. Quem somos</h2>
      <p>
        O {site.name} é operado por {site.legalName} (NIF {site.legalNif}), com sede em {site.legalAddress}. Contacto: {site.contactEmail}.
      </p>

      <h2>2. O serviço</h2>
      <p>
        O {site.name} permite escolher uma trend, enviar uma fotografia e receber um vídeo gerado por inteligência artificial em que a pessoa da fotografia reproduz o movimento da trend. Os vídeos são identificados como &quot;Gerado por IA&quot;. Ao publicá-los em redes sociais, deve cumprir as regras de cada rede sobre conteúdo gerado por IA.
      </p>

      <h2>3. Conta</h2>
      <ul>
        <li>Para gerar vídeos precisa de uma conta com o email confirmado. Declara ter 18 anos ou mais e que os dados que indica são verdadeiros.</li>
        <li>É responsável por manter a palavra-passe confidencial e por tudo o que for feito na sua conta. Avise-nos de imediato se suspeitar de uso indevido.</li>
        <li>Podemos suspender ou encerrar contas usadas em violação destes termos, mantendo, se for o caso, o direito à devolução das moedas por usar que a lei lhe garanta.</li>
      </ul>

      <h2>4. Moedas e preços</h2>
      <ul>
        <li>Os vídeos são pagos com moedas, compradas em pacotes. Os preços estão em euros e incluem o IVA à taxa legal em vigor.</li>
        <li>O custo em moedas de cada vídeo é mostrado antes de gerar. As moedas são descontadas quando pede a geração.</li>
        <li>As moedas só são creditadas depois de o pagamento ser confirmado. Multibanco e MB WAY podem demorar.</li>
        <li>Se a geração falhar, as moedas desse vídeo são devolvidas automaticamente à sua conta.</li>
        <li>Se um vídeo gerado com sucesso não corresponder ao que era razoável esperar, contacte-nos: analisamos cada caso e, quando se justifique, devolvemos as moedas.</li>
        <li>As moedas são pessoais, não são dinheiro, não podem ser transferidas nem trocadas por dinheiro, salvo quando a lei o impuser.</li>
        <li>Se apagar a conta, as moedas por usar perdem-se.</li>
      </ul>

      <h2>5. Direito de livre resolução</h2>
      <p>
        As moedas são conteúdo digital fornecido de imediato. Antes de pagar, pedimos o seu consentimento expresso para o fornecimento imediato e o reconhecimento de que, com o fornecimento iniciado, perde o direito de livre resolução de 14 dias (Decreto-Lei n.º 24/2014, artigo 17.º, alínea m). Enviamos a confirmação por email. Esta renúncia não afeta o direito à devolução das moedas de gerações falhadas nem os direitos de garantia legal.
      </p>

      <h2>6. Fotografias e conteúdo</h2>
      <ul>
        <li>Só pode enviar fotografias suas ou de pessoas que tenham autorizado expressamente, e que tenham 18 anos ou mais. Declara essa autorização no consentimento que dá antes de gerar.</li>
        <li>É proibido usar o serviço para enganar, difamar, burlar, constranger, assediar ou imitar alguém sem autorização, ou para criar conteúdo sexual, violento, que envolva menores ou ilegal.</li>
        <li>Não é permitido enviar fotografias de figuras públicas ou de terceiros sem a sua autorização.</li>
        <li>Mantém os direitos sobre a sua fotografia. Dá-nos apenas a licença necessária, limitada no tempo, para a tratar e gerar o vídeo que pediu.</li>
        <li>O vídeo gerado é seu para uso pessoal e para publicar nas suas redes. Não garantimos direitos sobre elementos de terceiros que a trend possa conter (por exemplo, música).</li>
        <li>Podemos recusar, remover ou comunicar às autoridades conteúdo que viole estes termos.</li>
      </ul>

      <h2>7. Disponibilidade dos vídeos</h2>
      <p>
        Cada vídeo fica disponível na sua biblioteca durante 90 dias, até à data indicada no próprio vídeo. Depois é eliminado e deixa de estar acessível. Descarregue o que quiser guardar. As fotografias que envia são eliminadas mais cedo, como explicado na Política de Privacidade.
      </p>

      <h2>8. Disponibilidade e responsabilidade</h2>
      <ul>
        <li>O serviço depende de fornecedores externos e pode ter interrupções ou atrasos. O tempo habitual de um vídeo é de alguns minutos, sem garantia de prazo.</li>
        <li>O resultado de uma geração por IA pode variar em qualidade e semelhança. Não garantimos um resultado específico.</li>
        <li>Respondemos nos termos da lei. Nada nestes termos exclui nem limita direitos que a lei garante aos consumidores.</li>
      </ul>

      <h2>9. Alterações</h2>
      <p>Podemos atualizar estes termos. Avisamo-lo das alterações relevantes antes de entrarem em vigor. As compras já feitas mantêm as condições com que foram feitas.</p>

      <h2>10. Reclamações e litígios</h2>
      <p>
        Pode contactar-nos em {site.contactEmail} ou reclamar no{" "}
        <a href={site.complaintsUrl} target="_blank" rel="noopener noreferrer">
          Livro de Reclamações Eletrónico
        </a>
        . Em caso de litígio de consumo, pode recorrer a uma entidade de Resolução Alternativa de Litígios. É aplicável a lei portuguesa.
      </p>
    </LegalLayout>
  );
}
