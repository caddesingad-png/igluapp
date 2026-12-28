import { Link } from "react-router-dom";
import LegalPage from "@/components/LegalPage";
import { PRIVACY_EMAIL } from "@/lib/contact";
import { language, t } from "@/lib/i18n";

const mail = <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>;

/** O Google Play exige uma página pública, fora do app, explicando como excluir a conta. */
const DeleteAccountInfo = () => (
  <LegalPage
    title={t("Excluir conta do IGLU")}
    sections={language === "pt" ? [
      { title: "Pelo aplicativo ou pelo site", body: <ol><li><Link to="/auth">Entre na sua conta</Link>.</li><li>Abra Perfil e toque em Configurações (engrenagem).</li><li>Toque em "Excluir minha conta" e confirme.</li></ol> },
      { title: "Sem acesso à conta", body: <p>Escreva para {mail} a partir do e-mail cadastrado, com o assunto "Excluir conta".</p> },
      { title: "O que é apagado", body: <p>E-mail, perfil, produtos, fotos, compras, orçamento, SETs, curtidas e seguidores. O acesso e o conteúdo público somem na hora; o restante é apagado em definitivo em até 30 dias. Nada é mantido depois disso, salvo o que a lei obrigar.</p> },
    ] : [
      { title: "In the app or on the website", body: <ol><li><Link to="/auth">Sign in to your account</Link>.</li><li>Open Profile and tap Settings (gear icon).</li><li>Tap "Delete my account" and confirm.</li></ol> },
      { title: "If you cannot sign in", body: <p>Write to {mail} from your registered email with the subject "Delete account".</p> },
      { title: "What is deleted", body: <p>Email, profile, products, photos, purchases, budget, SETs, likes and followers. Access and public content disappear immediately; everything else is permanently erased within 30 days. Nothing is kept after that, except where the law requires it.</p> },
    ]}
  />
);
export default DeleteAccountInfo;
