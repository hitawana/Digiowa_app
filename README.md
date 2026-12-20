# Digiowa

![status](https://img.shields.io/badge/status-pesquisa%20em%20andamento-yellow)

Levantamento de uma pesquisa em andamento, em Design Science Research, e portfólio: um app educacional Android com arquitetura offline-first, em que o professor libera os módulos por push do servidor, para apoio de aulas do ensino médio técnico em TI em escolas com pouca conexão e escasso equipamento.

## Problema

Nas escolas públicas do Maranhão, a conexão e os equipamentos estão abaixo da média do país. Pelo Censo Escolar 2025, 84,8% das escolas da rede pública do estado têm internet (a média do Brasil é 93,1%), e 47,1% têm computador para os alunos. Nos cursos técnicos, vários componentes dependem de equipamento específico, como kit de manutenção de computadores ou software de modelagem 3D.

O Digiowa leva para o celular do aluno ou para o tablet fornecido pelo governo o que falta para as aulas técnicas:

1. O professor libera um módulo para a turma na véspera da aula.
2. O aparelho baixa o módulo quando encontra conexão, mesmo fraca.
3. Sem depender de internet, o aluno consulta o guia teórico de revisão, resolve as atividades e mantém tudo salvo localmente no próprio aparelho.
4. A resposta chega ao professor quando houver internet, mesmo que atrasada.

Cada módulo segue a mesma ordem: **ver** (ilustração), **acompanhar** (animação ou simulação), **responder** (questionário salvo offline) e **enviar** (sincronização). O conteúdo segue a matriz e os ementários oficiais dos cursos técnicos em Informática para Internet e em Programação de Jogos Digitais (SEDUC-MA, 2024).

O método é Design Science Research (Hevner et al., 2004; Peffers et al., 2007): o artefato é construído e avaliado em ciclos. As hipóteses são atômicas, com um construto por hipótese, métrica objetiva e critério de refutação definidos antes da coleta.

## Escopo e Histórias de Usuário

```mermaid
%%{init: {"theme": "base", "flowchart": {"curve": "basis", "nodeSpacing": 36, "rankSpacing": 64, "padding": 12}, "themeVariables": {"fontSize": "14px", "lineColor": "#8a8f98", "edgeLabelBackground": "#ECEBE6", "primaryTextColor": "#17181a"}, "themeCSS": ".node rect, .node path, .node circle { filter: drop-shadow(3px 3px 0 #8a8f98); } .edgeLabel { border-radius: 4px; }"}}%%
flowchart LR
  ADM(["Administrativo · Painel Web"]) -->|vínculo às turmas| PROF(["Professor · App"])
  ADM -->|matrícula na turma| ALU(["Aluno · App"])
  PROF <-->|"liberação · acompanhamento"| API[("API")]
  ALU <-.->|"módulo · respostas"| API

  classDef perfil fill:#F4F4F0,stroke:#17181a,stroke-width:2px,color:#17181a
  classDef gestao fill:#F4F4F0,stroke:#17181a,stroke-width:3px,color:#17181a
  classDef nucleo fill:#7a3f1d,stroke:#17181a,stroke-width:2px,color:#F4F4F0
  class PROF,ALU perfil
  class ADM gestao
  class API nucleo
```

### Aluno

O aluno usa o app no celular ou no tablet. Todas as telas mostram, em texto, o estado da conexão.

| Tela | Como aluno, eu… | Dados envolvidos |
| --- | --- | --- |
| Apresentação e Ajuda | entendo como o app funciona antes da primeira tarefa | — |
| Acesso | entro com a turma e a matrícula que estão na lista da turma | Turma e matrícula |
| Início | vejo os módulos recebidos, filtro por estado e peço de novo um pacote que chegou com erro | Estado do módulo: Recebido, Baixado, Verificado, Concluído |
| Disciplinas e Disciplina | navego pelos módulos de cada disciplina do curso | Matriz e ementário do curso |
| Pastas | vejo as partes do módulo já baixadas no aparelho | Estado do download |
| Módulo | leio a aula em unidades curtas, respondo às questões, faço o laboratório e salvo para continuar depois | Progresso e respostas, no banco local |
| Resultado | vejo a nota, o gabarito e a explicação de cada questão | Respostas salvas |
| Pendências | acompanho as respostas que aguardam envio, envio e tento de novo se a rede cair | Fila de envio |
| Perfil | confiro meu nome e minha matrícula | Dados da lista da turma |
| Ajustes | escolho o tema (claro, escuro, alto contraste ou daltonismo), o tamanho da letra, a fonte para dislexia e a redução de animações | Preferências no aparelho |

O aluno não se cadastra e não edita os dados do próprio perfil: eles vêm da lista da turma.

### Professor

O professor é a ponta online do sistema. Ele entra com e-mail e senha e só enxerga as turmas vinculadas a ele. A API já atende o perfil: lista as turmas e os alunos, recebe o pacote do módulo, libera o módulo para a turma, mostra os recibos de entrega, reenvia para quem ainda não recebeu e reúne as respostas sincronizadas.

As telas do professor no app usam o mesmo Design System do aluno:

| Tela | Como professor, eu… |
| --- | --- |
| Painel da turma | escolho a turma e vejo, por módulo, quantos alunos estão em Enviado, Baixado, Recebido, Deslogado e Nunca acessou; filtro a lista de alunos por estado e reenvio para quem falta |
| Aluno na turma | vejo o estado de cada módulo, as respostas e a nota; valido as respostas com foto como certas ou erradas |
| Módulos | vejo os módulos e suas versões e libero um módulo para a turma, com confirmação |
| Editar módulo | corrijo texto, alternativas e gabarito e insiro foto na aula com descrição; salvo como rascunho no aparelho ou envio uma nova versão |

### Administrativo

Perfil de gestão, no Painel Web: cadastra professores, turmas e listas de alunos e vincula professores às turmas.

## Hipóteses

**O que a pesquisa investiga.** Se um app offline-first, com módulos liberados pelo professor por push, (1) preserva o trabalho do aluno sem conexão, (2) deixa claro o estado do envio, (3) apresenta o conteúdo com menor carga cognitiva e (4) aumenta a conclusão das atividades práticas e o acerto no questionário técnico.

São hipóteses de trabalho, formuladas a partir do levantamento bibliográfico (Blocos A a C) e testadas nos ciclos de avaliação do DSR. A pesquisa se organiza em três eixos: **Eixo 1**, arquitetura de software offline-first em sistemas educacionais; **Eixo 2**, UX e Design Instrucional em aplicativos educacionais; **Eixo 3**, viabilidade e evidências empíricas de aplicativos educacionais offline em contextos reais. Cada hipótese isola um único fator, e os limiares de refutação são fixados no protocolo antes da coleta.

**Hipótese principal**

| Código | Eixo | Fator isolado | Hipótese | Métrica | Refutada se | Base |
| --- | --- | --- | --- | --- | --- | --- |
| HP-1 | 3 | Acerto imediato | Estudantes que acompanham a aula com o app acertam mais no questionário técnico, logo após a aula, do que estudantes que têm a mesma aula sem o app. | Proporção de acertos no questionário técnico aplicado ao fim da aula | A diferença fica abaixo do limiar ou favorece o grupo sem o app | Bloco C · estudos empíricos |
| HP-2 | 3 | Retenção | A vantagem da HP-1 se mantém semanas depois. | Proporção de acertos no mesmo questionário, reaplicado após o intervalo definido no protocolo | A diferença fica abaixo do limiar ou favorece o grupo sem o app | Bloco C · estudos empíricos |

**Hipóteses por eixo**

| Código | Eixo | Fator isolado | Hipótese | Métrica | Refutada se | Base |
| --- | --- | --- | --- | --- | --- | --- |
| H1 | 1 | Integridade offline | Apps educacionais offline-first com sincronização assíncrona perdem menos atividades concluídas do que apps que exigem conexão permanente. | Taxa de atividades registradas com sucesso após falha de conexão | A diferença fica abaixo do limiar ou há mais perda de dados | Bloco A · revisões sistemáticas e estudo empírico |
| H2a | 1 | Reenvio | Mostrar o estado da sincronização reduz as tentativas repetidas de envio. | Número de reenvios por resposta, registrado pelo app | Não há redução acima do limiar | Bloco A · revisão sistemática |
| H2b | 1 | Incerteza percebida | Mostrar o estado da sincronização reduz a incerteza do aluno sobre o envio. | Itens de compreensão do estado do sistema no questionário de usabilidade | Não há redução, ou a compreensão piora | Bloco A · revisão sistemática |
| H3 | 2 | Carga cognitiva | Conteúdo dividido segundo princípios de Design Instrucional reduz a carga cognitiva percebida em relação a conteúdo longo e sem estrutura. | Escala de carga cognitiva (tempo de tarefa e erros como medidas secundárias) | Não há redução acima do limiar, ou a carga aumenta | Bloco B · norma e estudos de percepção |
| H4 | 3 | Conclusão de atividades práticas | Estudantes que utilizam o app offline-first concluem uma proporção maior das atividades práticas previstas do que estudantes do grupo de comparação. | Taxa de conclusão (atividades concluídas ÷ atividades previstas), registrada automaticamente pelo app | A diferença não é estatisticamente relevante, ou a taxa é inferior à do grupo de comparação | Bloco C · estudos empíricos |

Em um estudo de caso sem grupo de comparação, H4 assume a forma exploratória **H4-EXP**: a taxa de conclusão das atividades práticas no app atinge o patamar mínimo definido no protocolo antes da coleta (por exemplo, a média histórica da disciplina ou um critério institucional). A hipótese é refutada se a taxa observada ficar abaixo desse patamar.

Qualidade da entrega e percepção docente são construtos distintos da conclusão e ficam em sub-hipóteses próprias:

| Código | Eixo | Fator isolado | Hipótese | Métrica | Refutada se |
| --- | --- | --- | --- | --- | --- |
| H4-Q | 3 | Qualidade da entrega | As entregas produzidas com o app atingem, em média, o critério mínimo da rubrica do projeto. | Nota em rubrica padronizada, aplicada por dois avaliadores independentes | A média fica abaixo do critério mínimo, ou a concordância entre avaliadores é insuficiente |
| H4-P | 3 | Percepção docente | Professores percebem o app como útil para acompanhar e mediar as atividades práticas. | Entrevista semiestruturada ou questionário validado, com análise temática ou escala Likert | Predomina a percepção negativa, ou não há utilidade percebida |

H4-Q mede o desempenho na tarefa, e H4-P é um estudo qualitativo ou descritivo sobre mediação e adoção. Nenhuma das duas serve como evidência de eficácia sobre a conclusão.

## Fundamentação teórica

O embasamento está organizado em três blocos, um para cada grupo de hipóteses. As referências completas estão ao final.

- **Bloco A · Arquitetura offline e integridade (H1, H2a, H2b).** Persistência local, sincronização assíncrona, preservação de dados e comunicação do estado de envio. A revisão sistemática de Ningrum, Nan Cenka e Santoso (2026) descreve armazenamento local, fila de sincronização, validação, resolução de conflitos e padrões de interface para o estado offline, a partir de estudos sobretudo de saúde, agricultura e pagamentos. No recorte educacional, a revisão sistemática de Febrianty et al. (2026), com 35 estudos selecionados segundo o PRISMA 2020, reúne arquiteturas offline-first e de borda para ambientes de aprendizagem com baixa conectividade e aponta a falta de protocolos formais de resolução de conflitos para registros de aprendizagem gerados sem conexão. Katemba et al. (2026) avaliam um app de aprendizagem para Android de baixa especificação em comunidades com pouca banda.
- **Bloco B · Usabilidade e carga cognitiva (H3).** Hierarquia visual, contraste, tipografia, feedback e esforço percebido. As regras de contraste, área de toque e leitor de tela seguem o guia de acessibilidade do Android (Android Developers). Gandra (2021) trata do design de interface para aprendizagem offline; Balbin, Quendangan e Garcia (2025) avaliam, por escala de percepção, um material digital de revisão em app; Silva, Prabodhani e Herath (2026) descrevem feedback imediato e conteúdo em unidades curtas em um app de aprendizagem offline.
- **Bloco C · Aprendizagem e conclusão de atividades práticas (HP-1, HP-2, H4).** Taxa objetiva de conclusão, persistência comportamental e entrega de tarefas. Mbogo, Blake e Suleman (2015) medem a conclusão de tarefas de programação no celular; Narh-Kert (2026) compara recursos digitais offline de matemática com o ensino tradicional em conectividade intermitente; Admiraal et al. (2021) tratam de autonomia, motivação e desempenho com tecnologia móvel no ensino secundário. O recorte exato da H4 (offline-first, ensino técnico, conclusão objetiva e grupo de comparação) define o foco das buscas deste bloco.

## Artefato

<p align="center">
  <a href="docs/midia/digiowa-professor-mockup.mp4">
    <img src="docs/midia/digiowa-professor-mockup.webp" width="270" alt="Demonstração do app do professor no emulador: acesso por e-mail e senha, painel da turma com os estados de entrega, filtro dos alunos por estado, edição do módulo com texto da aula, foto, alternativa e gabarito, e rascunho salvo para editar depois">
  </a>
  <a href="docs/midia/digiowa-aluno-mockup.mp4">
    <img src="docs/midia/digiowa-aluno-mockup.webp" width="270" alt="Demonstração do app do aluno no emulador: acesso por turma e número de chamada, módulos, abertura do módulo, aula, questão respondida e ajustes de alto contraste e fonte para dislexia aplicados ao texto da aula">
  </a>
</p>

À esquerda, o app do professor; à direita, o app do aluno.

Cada mecanismo do app sustenta uma ou mais hipóteses:

| Componente | Mecanismo | Hipóteses |
| --- | --- | --- |
| Entrega do módulo | O push só avisa; o pacote é baixado em uma transferência separada, conferido por SHA-256 e passa pelos estados recebido → baixando → verificando → disponível ou falhou | H1 |
| Persistência local | SQLite com migrações versionadas guarda módulos, progresso, respostas e preferências no aparelho | H1 |
| Fila de envio | Nova tentativa automática, bloqueio de toque duplo e estado da rede escrito na tela | H2a, H2b |
| Sincronização | Envio idempotente das respostas: a mesma resposta enviada duas vezes é registrada uma só vez | H1, H2a |
| Conteúdo e interface | Aula em unidades curtas; 4 temas (claro, escuro, alto contraste e daltonismo), escala de fonte e fonte para dislexia | H3 |

## Decisões técnicas

| Tema | Decisão |
| --- | --- |
| Cliente | App Android com Expo SDK 58, React Native, TypeScript e Expo Router |
| Execução no emulador | Development build |
| Contrato | JSON versionado em `packages/contract` |
| Back-end | Node.js com TypeScript (Hono) |
| Banco | PostgreSQL |
| Painel Web | React com Vite e TypeScript |
| Organização | Monorepo com npm workspaces |

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| `apps/mobile` | App Android |
| `apps/api` | Back-end |
| `apps/admin` | Painel Web Administrativo |
| `packages/contract` | Contrato compartilhado entre app, API e painel |

## Como rodar

### Pré-requisitos

- Node.js 22 (veja `.nvmrc`)
- JDK 17, com `JAVA_HOME` definido
- Android SDK, com `ANDROID_HOME` definido, o emulador e uma AVD

### Comandos

Antes da primeira execução, copie `apps/api/.env.example` para `apps/api/.env` e preencha `JWT_SEGREDO` com um valor novo de pelo menos 32 caracteres. O próprio modelo traz o comando para gerá-lo.

```bash
npm install
npm run semear -w @digiowa/api   # dados de desenvolvimento: administrativo, professor, turmas e módulos
npm run api:dev                  # API em http://localhost:3333
npm run admin:dev                # painel em http://localhost:5173
```

Sem `DATABASE_URL`, a API usa um Postgres embutido na pasta `apps/api/.dados`.

### App no emulador

Na primeira vez, ou quando entrar uma biblioteca nativa nova, gere e instale a development build:

```bash
cd apps/mobile
npx expo run:android
```

Nas outras vezes, basta abrir:

```bash
cd apps/mobile
npx expo start --dev-client --android
```

No emulador, o app acessa a API em `http://10.0.2.2:3333`.

## Compliance legal

O desenho do Digiowa toma como referência normativa, para o contexto educacional com estudantes adolescentes, a Lei Geral de Proteção de Dados Pessoais e o Estatuto Digital da Criança e do Adolescente. O artefato opera com dados fictícios.

- **LGPD (Lei nº 13.709/2018).** O projeto adota o melhor interesse da criança e do adolescente (art. 14) e o princípio da necessidade (art. 6º, III): o acesso do aluno usa apenas turma e matrícula da lista da turma, e o uso do app independe de outros dados pessoais (art. 14, § 4º).
- **ECA Digital (Lei nº 15.211/2025).** A lei abrange aplicações de internet direcionadas a crianças e adolescentes (arts. 1º e 2º, I) e se aplica em conjunto com a LGPD (art. 3º). No projeto, ela orienta a configuração padrão mais protetiva em privacidade (art. 7º) e a ausência de perfilamento e de publicidade (art. 22).

## Licença

- Código-fonte: licença MIT.
- Textos da pesquisa e documentação: Creative Commons Atribuição 4.0 Internacional (CC BY 4.0).
- Fonte OpenDyslexic (`apps/mobile/assets/fonts`): SIL Open Font License 1.1, conforme o `OFL.txt` que a acompanha.

## Referências

<details>
  <summary>Ver referências bibliográficas utilizadas</summary>

### Método e contexto

- HEVNER, A. R. et al. Design science in information systems research. *MIS Quarterly*, v. 28, n. 1, 2004.
- PEFFERS, K. et al. A design science research methodology for information systems research. *Journal of Management Information Systems*, v. 24, n. 3, 2007.
- INEP. Censo Escolar da Educação Básica 2025.
- SEDUC-MA. Matriz e Ementário: Técnico em Informática para Internet e Técnico em Programação de Jogos Digitais. 2024.

### Eixo 1 · Arquitetura offline-first

- FEBRIANTY, A.; MAJID, N. W. A.; AZMAN, M. N. A.; PRESTOZA, M. J. R. Learning Analytics in Low-Connectivity Educational Environments: A Systematic Review of Offline-First and Edge Architectures. *Varidika*, v. 39, n. 1, 2026. DOI: 10.23917/varidika.v39i1.17273.
- KATEMBA, P.; SUMARLIN, S.; ASMARA, J.; NAATONIS, R. N. Breaking Connectivity Barriers: B-Smart as an Innovative Low-Bandwidth Mobile Learning Solution for Underserved Communities. *Journal Evaluation in Education*, v. 7, n. 2, p. 479-490, 2026. DOI: 10.37251/jee.v7i2.2769.
- NINGRUM, N. C. S.; NAN CENKA, B. A.; SANTOSO, H. B. Offline-Capable Mobile Application: A Systematic Literature Review of Research Trends, Synchronization Mechanisms, UI/UX Patterns, and Usability Evaluation. *Ranah Research*, v. 8, n. 3, p. 1721-1733, 2026. DOI: 10.38035/rrj.v8i3.2058.

### Eixo 2 · UX, Design Instrucional e interface

- ANDROID DEVELOPERS. Accessibility — Mobile. Disponível em: https://developer.android.com/design/ui/mobile/guides/foundations/accessibility. Acesso em: 14 dez. 2026.
- BALBIN, S. A.; QUENDANGAN, M. M.; GARCIA, R. E. The development and evaluation of a digital review material utilizing mobile application. *SciEnggJ*, v. 18, Special Issue, p. 202-218, 2025. DOI: 10.54645/202518SupHSO-98.
- GANDRA, A. *Interface Design for Offline Learning*. 2021. Dissertação (Mestrado Integrado em Engenharia Informática e Computação) — Universidade do Porto, Porto, 2021. Disponível em: https://repositorio-aberto.up.pt/bitstream/10216/135401/2/486980.pdf. Acesso em: 14 dez. 2026.
- SILVA, P. D.; PRABODHANI, C.; HERATH, D. Farm and Learn: An Offline Mobile Learning System Integrating AR, AI, and Game-Based Learning for Agricultural Education Among Children. *International Journal of Advanced Computer Science and Applications*, v. 17, n. 2, 2026. DOI: 10.14569/IJACSA.2026.0170249.

### Eixo 3 · Evidência comparativa

- ADMIRAAL, W. et al. Personalizing learning with mobile technology in a secondary school in the Netherlands: Effects on students' autonomy support, learning motivation and achievement. *The European Educational Researcher*, 2021. DOI: 10.31757/euer.333.
- MBOGO, C.; BLAKE, E.; SULEMAN, H. Phone for Novice Learners. In: INTERNATIONAL CONFERENCE MOBILE LEARNING, 11., 2015. Disponível em: https://files.eric.ed.gov/fulltext/ED562428.pdf. Acesso em: 14 dez. 2026.
- NARH-KERT, M. The Impact of Offline Digital Mathematics Resources on Student Learning Outcomes in Areas with Intermittent Connectivity. Springer, 2026. DOI: 10.1007/978-3-032-22072-1_8.

</details>
