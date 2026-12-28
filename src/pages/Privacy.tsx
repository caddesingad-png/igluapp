import LegalPage, { type LegalSection } from "@/components/LegalPage";
import { LEGAL_NAME, PRIVACY_EMAIL } from "@/lib/contact";
import { language, t } from "@/lib/i18n";

const mail = <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>;

const pt: LegalSection[] = [
  { body: <p>Esta Política explica quais dados o IGLU usa, por quê e como você controla isso. Ela segue a LGPD (Brasil) e o GDPR (União Europeia e Reino Unido).</p> },
  { title: "1. Quem é responsável", body: <p>{LEGAL_NAME || "A equipe do aplicativo IGLU"} é a controladora dos dados. Fale com a pessoa encarregada em {mail}.</p> },
  { title: "2. Dados que coletamos", body: <ul><li><strong>Conta:</strong> e-mail e senha (guardada de forma cifrada). Com Google ou Apple, recebemos seu e-mail e nome.</li><li><strong>Perfil (opcional):</strong> nome de exibição, foto e bio.</li><li><strong>Conteúdo:</strong> produtos, fotos, preços, anotações, compras, orçamento, SETs, curtidas e pessoas que você segue ou bloqueia.</li><li><strong>Técnicos:</strong> endereço IP e registros de acesso, para segurança.</li></ul> },
  { title: "3. Para que usamos", body: <ul><li>Fazer o aplicativo funcionar (execução do contrato).</li><li>Segurança, moderação e prevenção de abuso (interesse legítimo).</li><li>Identificar produtos e gerar reviews com IA (seu consentimento, pedido antes do primeiro uso).</li><li>Enviar e-mails de confirmação de conta e recuperação de senha.</li></ul> },
  { title: "3.1. O que não fazemos", body: <p>Não vendemos seus dados, não exibimos anúncios e não rastreamos você em outros aplicativos ou sites.</p> },
  { title: "4. Com quem compartilhamos", body: <ul><li><strong>Supabase e Lovable:</strong> hospedagem, banco de dados, login e envio de e-mails.</li><li><strong>Google (Gemini):</strong> ao usar a IA, recebe a foto do produto e, nas reviews, os nomes, marcas, categorias e preços da sua coleção. Não enviamos seu nome nem seu e-mail.</li><li><strong>Open Beauty Facts:</strong> ao escanear, recebe o número do código de barras.</li><li><strong>Outras pessoas:</strong> SETs públicos mostram nome do SET, ocasião, foto, dicas e o nome, marca, categoria e foto dos produtos, além do seu nome, foto e bio. Preços, compras e notas nunca aparecem.</li></ul> },
  { title: "5. Transferência internacional", body: <p>Esses fornecedores podem processar dados fora do seu país, com as garantias contratuais exigidas pela LGPD e pelo GDPR.</p> },
  { title: "6. Câmera e fotos", body: <p>Usamos a câmera e as fotos só quando você escolhe escanear ou adicionar uma imagem. A localização gravada na foto é removida antes do envio.</p> },
  { title: "7. Armazenamento no aparelho", body: <p>Guardamos no aparelho sua sessão, preferências e uma cópia da sua coleção para abrir mais rápido. A cópia é apagada quando você sai da conta. Não usamos cookies de publicidade.</p> },
  { title: "8. Por quanto tempo guardamos", body: <p>Enquanto a conta existir. Ao excluir a conta, o acesso e o conteúdo público somem na hora, e todos os dados são apagados em definitivo em até 30 dias. Cópias de segurança dos fornecedores expiram depois disso.</p> },
  { title: "9. Seus direitos", body: <><p>Você pode acessar, corrigir, exportar e excluir seus dados, retirar o consentimento, se opor a usos e reclamar à autoridade do seu país (no Brasil, a ANPD).</p><ul><li>Corrigir: no perfil.</li><li>Excluir: em Perfil &gt; Configurações &gt; Excluir minha conta, ou pela página <a href="/excluir-conta">excluir conta</a>.</li><li>Demais pedidos: {mail}. Respondemos em até 15 dias.</li></ul></> },
  { title: "10. Segurança", body: <p>As conexões são criptografadas e cada conta só acessa os próprios dados privados.</p> },
  { title: "11. Menores de idade", body: <p>O IGLU não é destinado a menores de 13 anos. Se soubermos de uma conta assim, ela será excluída.</p> },
  { title: "12. Alterações", body: <p>Mudanças importantes serão avisadas no aplicativo ou por e-mail antes de valerem.</p> },
];

const en: LegalSection[] = [
  { body: <p>This Policy explains which data IGLU uses, why, and how you control it. It follows the LGPD (Brazil) and the GDPR (European Union and United Kingdom).</p> },
  { title: "1. Who is responsible", body: <p>{LEGAL_NAME || "The IGLU app team"} is the data controller. Contact our data protection officer at {mail}.</p> },
  { title: "2. Data we collect", body: <ul><li><strong>Account:</strong> email and password (stored hashed). With Google or Apple, we receive your email and name.</li><li><strong>Profile (optional):</strong> display name, photo and bio.</li><li><strong>Content:</strong> products, photos, prices, notes, purchases, budget, SETs, likes and people you follow or block.</li><li><strong>Technical:</strong> IP address and access logs, for security.</li></ul> },
  { title: "3. How we use it", body: <ul><li>To make the app work (performance of the contract).</li><li>Security, moderation and abuse prevention (legitimate interest).</li><li>To identify products and generate reviews with AI (your consent, requested before first use).</li><li>To send account confirmation and password recovery emails.</li></ul> },
  { title: "3.1. What we do not do", body: <p>We do not sell your data, show ads or track you across other apps or websites.</p> },
  { title: "4. Who we share it with", body: <ul><li><strong>Supabase and Lovable:</strong> hosting, database, sign-in and email delivery.</li><li><strong>Google (Gemini):</strong> when you use AI, it receives the product photo and, for reviews, the names, brands, categories and prices in your collection. We do not send your name or email.</li><li><strong>Open Beauty Facts:</strong> when you scan, it receives the barcode number.</li><li><strong>Other people:</strong> public SETs show the SET name, occasion, photo, tips and the name, brand, category and photo of the products, plus your name, photo and bio. Prices, purchases and notes are never shown.</li></ul> },
  { title: "5. International transfers", body: <p>These providers may process data outside your country, under the contractual safeguards required by the LGPD and the GDPR.</p> },
  { title: "6. Camera and photos", body: <p>We use the camera and photos only when you choose to scan or add an image. Any location stored in the photo is removed before upload.</p> },
  { title: "7. Storage on your device", body: <p>We keep your session, preferences and a copy of your collection on the device so the app opens faster. The copy is erased when you sign out. We do not use advertising cookies.</p> },
  { title: "8. How long we keep it", body: <p>For as long as your account exists. When you delete it, access and public content disappear immediately and all data is permanently erased within 30 days. Our providers' backups expire after that.</p> },
  { title: "9. Your rights", body: <><p>You can access, correct, export and delete your data, withdraw consent, object to uses and complain to your country's authority.</p><ul><li>Correct: in your profile.</li><li>Delete: in Profile &gt; Settings &gt; Delete my account, or on the <a href="/delete-account">delete account</a> page.</li><li>Other requests: {mail}. We reply within 15 days.</li></ul></> },
  { title: "10. Security", body: <p>Connections are encrypted and each account can only access its own private data.</p> },
  { title: "11. Children", body: <p>IGLU is not intended for children under 13. If we learn of such an account, it will be deleted.</p> },
  { title: "12. Changes", body: <p>We will announce important changes in the app or by email before they take effect.</p> },
];

const Privacy = () => <LegalPage title={t("Política de Privacidade")} updatedAt="2026-12-28" sections={language === "pt" ? pt : en} />;
export default Privacy;
