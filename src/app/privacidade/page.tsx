import type { Metadata } from "next";
import { FaceSwapPrivacy } from "@/components/FaceSwapEntry";
import { LegalLayout } from "@/components/LegalLayout";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Política de Privacidade" };

export default function Privacy() {
  return (
    <LegalLayout title="Política de Privacidade" updated="2 de janeiro de 2027">
      <h2>1. Responsável pelo tratamento</h2>
      <p>
        {site.legalName}, NIF {site.legalNif}, {site.legalAddress}. Contacto para questões de privacidade: {site.contactEmail}.
      </p>

      <h2>2. Dados que tratamos, para quê e com que base</h2>
      <ul>
        <li>
          <strong>Conta:</strong> email. Nome, telemóvel, NIF e palavra-passe (guardada cifrada, nunca em claro) só se os quiser indicar. Para criar e gerir a conta, enviar-lhe os códigos para entrar e emitir faturas. Base: execução do contrato e obrigação legal.
        </li>
        <li>
          <strong>Fotografias e vídeos que envia:</strong> só para gerar o vídeo que pediu. Uma fotografia de rosto pode revelar dados biométricos; tratamo-la com o seu consentimento expresso, que pode retirar. Removemos a localização e os metadados (EXIF) da fotografia ao recebê-la.
        </li>
        <li>
          <strong>Vídeos gerados:</strong> guardados na sua biblioteca para os ver e descarregar. Base: execução do contrato.
        </li>
        <li>
          <strong>Pagamentos:</strong> o pagamento é feito na página segura do Stripe. Não vemos nem guardamos os dados do cartão. Guardamos o registo da compra (pacote, valor, data, estado) e os movimentos de moedas. Base: execução do contrato e obrigação legal.
        </li>
        <li>
          <strong>Segurança e prevenção de abuso:</strong> endereço IP, tentativas de início de sessão e registos técnicos, para proteger as contas e o serviço. Base: interesse legítimo.
        </li>
        <li>
          <strong>Passos no site:</strong> contamos quantas vezes por dia cada passo é usado (abrir a página, escolher a foto, pagar) e a partir de que trend e anúncio. São só totais: não dizem quem foi e não usam cookies. Base: interesse legítimo em melhorar o site.
        </li>
        <li>
          <strong>Origem do registo:</strong> só se aceitar a medição, a etiqueta do link por onde chegou (rede, campanha e vídeo), para saber que publicações trazem clientes. Base: consentimento, que pode retirar em Cookies; para apagar a etiqueta já guardada na conta, escreva para {site.contactEmail}.
        </li>
        <li>
          <strong>Convites (Indique e ganhe):</strong> se criar conta com o convite de alguém, guardamos quem o convidou, para lhe atribuir as moedas, e uma impressão cifrada do endereço IP do registo, para travar contas falsas. Quem o convidou só vê quantos amigos criaram conta e quantos fizeram uma compra que conta, nunca quem são. Base: execução do contrato e interesse legítimo na prevenção de abuso.
        </li>
        <li>
          <strong>Marketing:</strong> só se o aceitar, em caixa própria e desmarcada por defeito. Pode retirar a qualquer momento.
        </li>
      </ul>

      <h2>3. Com quem partilhamos</h2>
      <p>Usamos prestadores que tratam dados em nosso nome (subcontratantes), apenas para o que é necessário:</p>
      <ul>
        <li>
          <strong>Fornecedor de geração de vídeo por IA:</strong> recebe a sua fotografia e o vídeo de referência para gerar o vídeo. Pode tratar dados fora do Espaço Económico Europeu (por exemplo, nos Estados Unidos). Essas transferências são feitas com as garantias previstas no RGPD, como cláusulas contratuais-tipo.
        </li>
        <li>
          <strong>Stripe:</strong> processamento de pagamentos.
        </li>
        <li>
          <strong>Meta e Google:</strong> só se aceitar os cookies de publicidade, recebem as visitas às páginas de venda, a criação de conta e o valor das compras. Base: consentimento, que pode retirar em Cookies.
        </li>
        <li>
          <strong>Resend:</strong> envio dos emails do serviço (códigos para entrar, recuperação de palavra-passe, confirmação de compra).
        </li>
        <li>
          <strong>Alojamento:</strong> Railway (servidor e base de dados), Vercel (site) e o serviço de armazenamento de ficheiros que usamos para as fotografias e vídeos.
        </li>
      </ul>
      <p>Nós não vendemos os seus dados nem os usamos para treinar modelos de IA.</p>

      <h2>4. Conservação</h2>
      <ul>
        <li>Fotografias e vídeos de referência que envia: eliminados do nosso armazenamento ao fim de 30 dias.</li>
        <li>Vídeos gerados: 90 dias, até à data indicada em cada vídeo na biblioteca. Depois são eliminados.</li>
        <li>Impressão do endereço IP de um registo por convite: enquanto a conta existir. É apagada com a conta.</li>
        <li>Códigos para entrar: valem 15 minutos e são apagados ao fim de um dia. Não guardamos o código nem o email em claro junto dele.</li>
        <li>Conta: enquanto existir. Ao apagá-la, removemos os seus dados e ficheiros.</li>
        <li>Registos de compras e de movimentos de moedas: conservados pelo prazo fiscal e contabilístico legal, sem dados que o identifiquem depois de apagar a conta.</li>
        <li>O fornecedor de IA pode manter temporariamente os ficheiros no seu sistema, por um prazo curto, para entregar o resultado.</li>
      </ul>

      <FaceSwapPrivacy />

      <h2>5. Os seus direitos</h2>
      <p>
        Pode aceder, retificar, exportar e apagar os seus dados na página <a href="/conta">Conta</a>, retirar o consentimento e opor-se a certos tratamentos. Também pode contactar-nos em {site.contactEmail}. Retirar o consentimento não afeta o que foi feito antes, mas impede novas gerações com a sua fotografia. Tem o direito de reclamar à Comissão Nacional de Proteção de Dados (CNPD).
      </p>

      <h2>6. Segurança</h2>
      <p>Ligações cifradas, palavras-passe com hash seguro, ficheiros em armazenamento privado com ligações temporárias, limites contra abuso e acesso restrito aos dados. Nenhum sistema é infalível; se houver uma violação que o afete, avisamo-lo nos prazos legais.</p>

      <h2>7. Menores</h2>
      <p>Só maiores de 18 anos podem enviar fotografias e vídeos, e só de pessoas com 18 anos ou mais. Não podem ser enviadas imagens de menores.</p>

      <h2>8. Cookies</h2>
      <p>
        Ver a <a href="/cookies">Política de Cookies</a>.
      </p>
    </LegalLayout>
  );
}
