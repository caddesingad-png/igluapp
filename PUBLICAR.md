# Publicar o IGLU na App Store e no Google Play

Siga na ordem. O passo 1 vem antes de tudo: o app novo depende do banco atualizado.

## 1. Atualizar o servidor (no Lovable)

1. Faça um backup do banco.
2. Envie este código para o GitHub.
3. No Lovable, peça: *"Aplique a migração `20261228120000_store_readiness.sql` e publique as funções `identify-product`, `review-product`, `delete-account`, `purge-accounts` e `auth-email-hook`."*
4. Só depois publique o site.
5. Nas configurações de autenticação, confirme:
   - endereços de retorno: `https://igluapp.lovable.app/auth/callback` e `https://igluapp.lovable.app/reset-password`;
   - senha mínima de 8 caracteres.
6. Teste no site: criar conta, trocar senha, identificar um produto com IA e ver um SET público de outra conta.
7. Agende uma conta de teste para exclusão e confira nos logs se `purge-accounts` responde sem erro 401.

## 2. Preencher antes de enviar

| O quê | Onde |
|---|---|
| E-mails de contato que você realmente lê. Hoje usam `@igluapp.com`, mas o site e os e-mails automáticos usam `@weareiglu.com` | `src/lib/contact.ts` |
| Nome ou razão social responsável | `src/lib/contact.ts` (`LEGAL_NAME`) |
| Identificador `com.iglu.app`: é o que você já usava. **Não mude**, senão as lojas tratam como outro app | Já configurado |
| Links de Privacidade, Termos e Contato em weareiglu.com, que hoje não levam a lugar nenhum | Site |

Peça a um advogado para revisar os Termos e a Política.

## 3. Contas de desenvolvedor

- **Apple Developer:** US$ 99 por ano.
- **Google Play Console:** US$ 25, uma vez. Conta pessoal nova precisa de **teste fechado com 12 pessoas por 14 dias seguidos** antes de publicar. Conta de empresa não passa por isso.
- Conta de empresa costuma exigir número D-U-N-S (gratuito, pode demorar).

## 4. Gerar os aplicativos

Você precisa de Node 22 ou mais novo, Xcode 26 ou mais novo e Android Studio 2025.2.1 ou mais novo.

```sh
npm install
npm run ios       # abre no Xcode
npm run android   # abre no Android Studio
```

Repita esses comandos a cada mudança no código.

### iPhone (Xcode)

1. App > Signing & Capabilities > escolha seu time.
2. Teste em um iPhone real.
3. Product > Archive > Distribute App > App Store Connect.
4. Teste pelo TestFlight antes de enviar para revisão.

### Android (Android Studio)

**Use a chave que você já tem:** `Documentos/Igluapp/Untitled.jks`, alias `iglu`. Não crie outra: o Google recusa atualizações assinadas com chave diferente.

1. Guarde uma cópia da chave e das senhas fora do computador (gerenciador de senhas, nuvem). Nunca no GitHub.
2. No Android Studio, abra a pasta `android` do projeto e espere terminar de carregar.
3. Build > Generate Signed App Bundle > Android App Bundle > escolha a chave, digite as senhas e selecione `release`.
4. O arquivo `app-release.aab` é o que você envia no Google Play Console.

Esta versão é a **1.1.0 (código 3)**. A anterior, de junho, era a 1.0.1 (código 2). A cada envio, aumente `versionCode` em `android/app/build.gradle` e Build no Xcode.

### O que testar no aparelho

- [ ] Login, cadastro e "Esqueci minha senha"
- [ ] Escanear um código de barras e tirar uma foto
- [ ] Compartilhar um SET
- [ ] Topo e barra inferior sem cortes; teclado sem cobrir campos
- [ ] Botão voltar do Android
- [ ] Modo avião com a biblioteca já carregada
- [ ] Excluir a conta

## 5. Textos das lojas

**Nome:** Iglu: Coleção de Maquiagem / Iglu: Makeup Collection

**Subtítulo (Apple):** Produtos, gastos e looks / Products, spending & looks

**Descrição curta (Google):**
- PT: Organize suas maquiagens, controle gastos e monte looks com o que você já tem.
- EN: Organize your makeup, track spending and build looks with what you own.

**Palavras-chave (Apple):**
- PT: `maquiagem,cosméticos,batom,beleza,organizar,validade,gastos,look,necessaire,base`
- EN: `makeup,cosmetics,lipstick,beauty,organizer,expiry,budget,looks,vanity,foundation`

**Descrição (PT)**

> Saiba o que você tem, quanto gastou e o que combina.
>
> O IGLU guarda sua coleção de maquiagem em um só lugar:
>
> • Cadastre produtos com foto, código de barras ou identificação por IA
> • Registre cores, preços, lojas e a validade após abrir
> • Defina um orçamento mensal e veja para onde vai o dinheiro
> • Monte SETs para cada ocasião e anote sua técnica por camadas
> • Descubra looks de outras pessoas e compartilhe os seus
> • Antes de comprar, compare com o que você já tem
>
> Seus preços, compras e notas são sempre privados.
> As análises por IA podem conter erros.

**Descrição (EN)**

> Know what you own, what you've spent and what goes together.
>
> IGLU keeps your makeup collection in one place:
>
> • Add products by photo, barcode or AI identification
> • Record shades, prices, stores and shelf life after opening
> • Set a monthly budget and see where the money goes
> • Build SETs for every occasion and note your technique layer by layer
> • Discover other people's looks and share your own
> • Before buying, compare with what you already have
>
> Your prices, purchases and notes are always private.
> AI analyses may contain errors.

**Links**
- Privacidade: `https://igluapp.lovable.app/privacidade`
- Exclusão de conta (Google pede): `https://igluapp.lovable.app/excluir-conta`

**Imagens prontas em `store/`:** ícone da Apple, ícone do Google e imagem de destaque do Google. **Faltam as capturas de tela**: tire no aparelho ou simulador, com produtos reais seus.

## 6. Formulários de privacidade

| Dado | Coletado | Ligado à pessoa | Rastreamento | Para quê |
|---|---|---|---|---|
| E-mail, nome, ID de usuária | Sim | Sim | Não | Funcionamento |
| Fotos | Sim | Sim | Não | Funcionamento |
| Conteúdo (produtos, notas, SETs) | Sim | Sim | Não | Funcionamento |
| Histórico de compras, orçamento | Sim | Sim | Não | Funcionamento |
| Localização, contatos, anúncios | Não | | | |

- Dados criptografados em trânsito: sim. Exclusão pela usuária: sim.
- Compartilhamento com terceiros: Google Gemini (com autorização) e Open Beauty Facts (só o código de barras).
- Conteúdo de usuárias: sim, com denúncia, bloqueio e moderação. IA generativa: sim.
- Faixa etária: 13 anos ou mais.
- Para vender na União Europeia, a Apple pede que você declare se atua como comerciante (DSA).

## 7. Notas para a revisão da Apple

Crie uma conta de demonstração com produtos cadastrados e informe o login. Cole:

> Demo account: [email] / [password]
> IGLU is a personal makeup inventory with camera barcode scanning, native sharing and offline access to the saved library.
> User-generated content: open Sets > Descobrir, open any SET, tap the ⋮ menu to Report or Block. Reports are reviewed within 24 hours.
> AI: first use shows a consent dialog naming Google Gemini.
> Account deletion: Profile > gear icon > Excluir minha conta.
> The app is available in Portuguese and English (follows the device language).

Se a Apple alegar que o app é "só um site" (regra 4.2), o reforço mais forte é uma notificação avisando quando um produto está perto de vencer.

## 8. Obrigar a atualização do app

Use quando uma versão antiga tiver um erro grave ou quando trocar de servidor.

1. Publique a versão nova na loja e espere ficar disponível para todos.
2. Em `public/app-config.json`, aumente `minVersion` (ex.: `"1.1.0"`).
3. Publique o site. Quem tiver versão menor verá o aviso ao abrir o app.

Quando o app entrar na App Store, preencha `iosUrl` com o link dele.

## 9. Rotina de moderação

Você prometeu responder denúncias em até 24 horas. Veja as abertas no editor SQL:

```sql
select * from content_reports where status = 'open' order by created_at;
```

- Ocultar um SET: `update sets set hidden_at = now() where id = '...';`
- Liberar um SET: `update sets set hidden_at = null where id = '...';`
- Encerrar a denúncia: `update content_reports set status = 'actioned' where id = '...';`
- Bloquear um termo novo: `insert into moderation_terms values ('termo');`

A lista de termos começa pequena. Amplie com o que fizer sentido para o seu público.
