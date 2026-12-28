# IGLU: o que foi corrigido

Revisão do commit `50949e0`. "Provado" = reproduzi o erro no código ou banco original e confirmei a correção em teste.

## Críticos

| # | Problema | Efeito | Correção |
|---|---|---|---|
| 1 | A exclusão definitiva de contas falhava inteira: o Supabase bloqueia apagar arquivos por SQL (provado) | Nenhuma conta excluída era apagada. Descumpre LGPD, GDPR e regras das lojas | Função `purge-accounts`, pela API oficial, de hora em hora |
| 2 | Qualquer usuária podia inserir produtos no SET de outra (provado) | Adulteração de conteúdo alheio | Regras de acesso exigem ser dona do SET e do produto |
| 3 | Dava para alterar o próprio número de curtidas pela API (provado: 9.999) | Fraude no ranking de Descobrir | Permissão só nas colunas editáveis |
| 4 | Qualquer visitante podia listar a pasta de avatares (provado) | Expunha os IDs de todas as usuárias | Cada pessoa lista só os próprios arquivos |
| 5 | Sem denúncia, bloqueio nem filtro de conteúdo | Reprovação certa na Apple (regra 1.2) e no Google | Denunciar, bloquear, filtro de termos e ocultação após 3 denúncias |
| 6 | Fotos e coleção iam para a IA do Google sem autorização | Reprovação na Apple (5.1.2) e problema com LGPD/GDPR | Pedido de autorização antes do primeiro uso |
| 7 | IA sem limite por usuária | Uma conta podia gastar todos os seus créditos | 5 usos por dia de cada tipo, ajustável em `AI_DAILY_LIMIT` |
| 8 | Modelo de IA aposentado pelo Google em 01/12/2026 | Identificação e reviews podem falhar ou mudar de custo | Modelo novo, com reserva e troca por `AI_MODEL` |

## Funções que não funcionavam

| # | Problema | Correção |
|---|---|---|
| 9 | Perfil de outras pessoas abria como "não encontrado"; autoras viravam "Usuária" (provado) | View pública refeita, só com nome, foto e bio |
| 10 | SET público aparecia sem nenhum produto para os outros (provado) | Função que mostra só nome, marca, categoria e foto |
| 11 | Curtidas não somavam em SETs de outras pessoas (provado) | Contador corrigido e recalculado |
| 12 | Seguidores de outras pessoas sempre 0 ou 1 | Contagem no servidor |
| 13 | Depois de trocar a senha, a pessoa ficava presa na tela de senha | Navegação refeita |
| 14 | O leitor de código de barras preenchia uma categoria em inglês que não existe no formulário | Categorias unificadas |
| 15 | As cores digitadas no cadastro sumiam (iam para um campo que nenhuma tela lê) | Gravadas no lugar certo; as antigas são recuperadas na migração |
| 16 | Compra do dia 1º entrava no mês anterior; à noite a data padrão era a de amanhã | Datas no fuso da pessoa |
| 17 | Histórico não mostrava a marca | Corrigido |
| 18 | Editar preço ou data não atualizava Finanças | Sincronizados |
| 19 | Sair da conta não funcionava com o servidor fora do ar | Sessão removida do aparelho sempre |
| 20 | A fonte da marca nunca carregava no app publicado | Embutida no app |
| 21 | Fotos quebravam sem o plano pago do Supabase | Usa a foto original |
| 22 | Sem internet, dizia "coleção vazia" | Mostra os dados salvos ou "tentar novamente" |
| 23 | Erros da IA apareciam em inglês técnico | Mensagem real, traduzida |

## Perda de dados e privacidade

- **Editar SET** apagava todos os produtos e regravava. Uma queda de internet esvaziava o SET e ainda dizia "atualizado". Agora só muda a diferença.
- **Formulários perdiam o texto digitado** quando a sessão renovava ou a pessoa voltava ao app.
- **Produto recém-editado aparecia com dados velhos**, por causa do cache do site.
- **Compartilhar um SET privado o tornava público sem avisar.** Agora pergunta antes.
- **O começo do e-mail virava nome público** no cadastro. Removido.
- **Dados pessoais ficavam no aparelho** depois de sair. Agora são apagados.
- **Fotos trocadas ou excluídas** ficavam para sempre no servidor. Agora são removidas.
- **A Política de Privacidade dizia 30 dias** para exclusão e o app fazia 90. Agora são 30 nos dois.
- **A câmera podia ficar ligada** se o leitor fosse fechado rápido.

## Uso global

- Português e inglês completos, inclusive Termos e Privacidade. O idioma segue o aparelho e pode ser trocado em Configurações.
- 24 moedas (antes, só real). Contas atuais continuam em real. Trocar a moeda muda o símbolo, não converte valores.
- Datas e números no formato da região. E-mails com um trecho em inglês.
- Índices no banco e reordenação em 1 requisição (antes, uma por produto).
- Download inicial de 477 KB para cerca de 200 KB.

## Layout e acessibilidade

- Campos de login colados na borda, topo do produto cortado, barra inferior espremida no iPhone, botões de 20 px. Tudo ajustado.
- Botões de ícone têm nome para leitores de tela.

## Decisões que tomei (mude se quiser)

- Prazo de exclusão: **30 dias**, porque era o que a sua Política já prometia.
- Nomes públicos iguais ao começo do e-mail são **apagados** na migração; o app convida a pessoa a escolher outro.
- No app das lojas **não há login com Google/Apple**: o do Lovable só funciona no site. Quem criou conta assim entra usando "Esqueci minha senha".
- A segunda apresentação, repetida logo após o cadastro, foi removida.
- "O que dizem na internet" virou "Reputação do produto", porque a IA não consulta a internet.

## Limites desta revisão

- Testado com banco local e servidor simulado, em tela de celular. **Não foi testado em aparelho real nem compilado no Xcode ou Android Studio.**
- As funções do servidor foram conferidas e empacotadas, mas não executadas no seu Supabase.
- Restam 5 alertas moderados em ferramentas de build, que não vão para o app.
- Há 173 avisos de estilo do ESLint, quase todos `any` que já existiam.
