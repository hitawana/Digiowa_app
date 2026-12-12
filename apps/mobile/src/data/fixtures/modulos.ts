import type { Disciplina, Modulo } from '@digiowa/contract';

/**
 * Dados fictícios locais da Fase 2, transcritos de ../Modulos/*.md.
 * Os 4 roteiros que existem: 1.1, 1.3, 2.2 e 2.3.
 */

export const DISCIPLINAS: Disciplina[] = [
  { id: 'acso', nome: 'Arquitetura de Computadores e Sistemas Operacionais', sigla: 'ACSO', cargaHoraria: 40 },
  { id: 'lpoo', nome: 'Lógica de Programação e POO', sigla: 'LPOO', cargaHoraria: 80 },
];

export const MODULO_1_1: Modulo = {
  id: 'acso-1-1',
  numero: '1.1',
  titulo: 'Camadas do sistema: hardware, firmware, SO e drivers',
  disciplinaId: 'acso',
  objetivo:
    'Diferenciar as responsabilidades de hardware, firmware, sistema operacional e drivers na comunicação entre componentes físicos e aplicativos.',
  versao: 1,
  aula: {
    unidades: [
      {
        titulo: 'A pilha de execução: do silício à tela',
        texto:
          'Todo computador, console ou celular funciona em camadas, da base física até a interface que você toca. Na base está o hardware, que entende só sinais elétricos binários. No topo estão os aplicativos e jogos. Entre os dois, três camadas de software traduzem e organizam cada comando.',
        esquema: ['Aplicativos e jogos', 'Sistema operacional', 'Drivers + firmware', 'Hardware'],
        destaque: 'O aplicativo nunca fala direto com o chip; ele depende da cadeia de camadas abaixo dele.',
      },
      {
        titulo: 'Firmware: o primeiro código a acordar',
        texto:
          'O firmware fica gravado num chip de memória não volátil da placa-mãe ou de um periférico (BIOS ou UEFI). Ao ligar o aparelho, antes do sistema operacional existir na RAM, ele executa o POST, testa processador, memória e teclado, e localiza o sistema para iniciar o boot.',
        destaque: 'Sem firmware íntegro, o aparelho nem mostra a imagem inicial.',
      },
      {
        titulo: 'Sistema operacional: o gerente de recursos',
        texto:
          'O sistema operacional (Android, Windows, Linux) assume depois do firmware. Ele gerencia o tempo do processador, o espaço na RAM e o acesso a arquivos e dispositivos. Assim, um app é feito uma vez para a plataforma, sem reescrever código para cada marca de peça.',
        destaque: 'Quando um jogo e uma notificação rodam juntos, o SO divide o processador entre os dois.',
      },
      {
        titulo: 'Drivers: os tradutores especializados',
        texto:
          'O SO não conhece os detalhes de todas as placas e controles do mercado. O driver, fornecido pelo fabricante, traduz os comandos entre o SO e aquele hardware. Sem driver, o sistema detecta o aparelho, mas funciona em modo genérico ou falha nos recursos avançados.',
        destaque: 'Firmware vive no chip e liga o aparelho. Driver vive no SO e traduz para um hardware específico.',
      },
    ],
  },
  questoes: [
    {
      id: 'q1',
      tipo: 'multipla',
      enunciado:
        'Ao ligar o computador do laboratório, a placa-mãe testa a RAM, identifica o teclado e procura o SSD para carregar o sistema. Qual camada faz essa rotina antes do sistema operacional?',
      opcoes: ['Driver de barramento USB', 'Firmware (BIOS/UEFI)', 'Aplicativo gerenciador de tarefas', 'Kernel da interface gráfica'],
      gabarito: 1,
      explicacao: 'O firmware fica na placa-mãe e executa o POST e a busca pelo boot antes de o SO ser carregado na RAM.',
    },
    {
      id: 'q2',
      tipo: 'multipla',
      enunciado:
        'Uma estudante instalou uma placa de vídeo. O sistema liga, mas os jogos rodam a 5 quadros por segundo e aparece só "Adaptador de Vídeo Básico". O que falta instalar?',
      opcoes: ['Firmware da fonte de alimentação', 'Driver do fabricante da placa de vídeo', 'Novo sistema de arquivos no SSD', 'Emulador de sistema operacional'],
      gabarito: 1,
      explicacao: 'O driver traduz as chamadas gráficas do SO e do jogo para a GPU. Sem ele, o SO usa um controlador genérico.',
    },
    {
      id: 'q3',
      tipo: 'multipla',
      enunciado:
        'Um controle sem fio recebe uma correção que fica gravada na memória interna dele e vale em qualquer console ou computador. Essa atualização mudou o:',
      opcoes: ['Firmware do controle', 'Driver de áudio do computador', 'Aplicativo de loja digital', 'Gerenciador de janelas do SO'],
      gabarito: 0,
      explicacao: 'O código foi gravado no próprio periférico e vai junto com ele: é firmware.',
    },
    {
      id: 'q4',
      tipo: 'pratica',
      enunciado:
        'Um app precisa salvar uma imagem no SSD. Escreva as 4 camadas por onde o comando passa, do Aplicativo ao Hardware, separadas por hífen. Camadas: Driver, Hardware, Aplicativo, Sistema Operacional.',
      aceitas: ['Aplicativo - Sistema Operacional - Driver - Hardware', 'Aplicativo-Sistema Operacional-Driver-Hardware'],
      gabaritoTexto: 'Aplicativo - Sistema Operacional - Driver - Hardware',
      explicacao: 'O app pede a gravação ao SO; o SO aciona o driver de armazenamento; o driver envia os sinais ao SSD.',
    },
  ],
  laboratorio: {
    tipo: '3d',
    nome: 'Lab 1.1',
    titulo: 'Raio-X do computador',
    tarefa: 'Ligue a energia, conecte o controle USB e resolva o diagnóstico sorteado.',
  },
};

export const MODULO_1_3: Modulo = {
  id: 'acso-1-3',
  numero: '1.3',
  titulo: 'Software livre, código aberto e licenças',
  disciplinaId: 'acso',
  objetivo:
    'Distinguir software proprietário, software livre e código aberto, aplicando uso perpétuo, uso temporário, copyright, copyleft e Creative Commons em projetos de TI e jogos.',
  versao: 1,
  aula: {
    unidades: [
      {
        titulo: 'Proprietário vs. software livre e código aberto',
        texto:
          'No software proprietário, o código é fechado e pertence ao fabricante: você só recebe uma autorização limitada de uso. No software livre (executar, estudar, modificar e redistribuir) e no código aberto, o código fica acessível para auditoria e adaptação, conforme a licença.',
        esquema: ['Proprietário', 'Código fechado', 'Uso restrito pelo contrato'],
      },
      {
        titulo: 'Uso perpétuo vs. uso temporário',
        texto:
          'Uma licença de uso perpétuo libera aquela versão para sempre, após um pagamento único. O uso temporário (assinatura ou SaaS) só vale enquanto você renova; parou de pagar, o acesso é bloqueado.',
        destaque: 'Livre ou aberto fala da liberdade sobre o código, não de preço zero.',
      },
      {
        titulo: 'Copyright vs. copyleft',
        texto:
          'O copyright reserva todos os direitos ao autor. O copyleft (como a GPL) autoriza usar, alterar e redistribuir, desde que todo derivado mantenha a mesma licença livre.',
        destaque: 'Permissivas (MIT, BSD) aceitam produto fechado com aviso de autoria. Copyleft (GPL) exige abrir o derivado.',
      },
      {
        titulo: 'Creative Commons para artes e trilhas',
        texto:
          'Imagens, modelos 3D, ícones e músicas usam Creative Commons. BY exige crédito ao autor. NC proíbe uso comercial. ND proíbe modificar. SA exige que a adaptação use a mesma licença.',
      },
    ],
  },
  questoes: [
    {
      id: 'q1',
      tipo: 'multipla',
      enunciado:
        'Uma equipe pôs uma biblioteca GPL (copyleft) no núcleo de um jogo comercial e quer vender o jogo com o código fechado. Essa prática é:',
      opcoes: [
        'Permitida: código na internet vira domínio público',
        'Irregular: copyleft exige liberar o derivado com a mesma licença',
        'Permitida só se o jogo for vendido por assinatura',
        'Irregular só se a equipe não pagar royalties mensais',
      ],
      gabarito: 1,
      explicacao: 'A reciprocidade do copyleft obriga a obra derivada distribuída a manter a licença aberta original.',
    },
    {
      id: 'q2',
      tipo: 'multipla',
      enunciado: 'A trilha de um jogo vendido com anúncios usa uma música CC BY-NC 4.0. A equipe pode usar essa faixa?',
      opcoes: [
        'Sim, se puser o nome do compositor nos créditos',
        'Não: NC proíbe uso com fins lucrativos',
        'Sim: toda licença Creative Commons libera uso comercial',
        'Não: BY proíbe músicas em jogos',
      ],
      gabarito: 1,
      explicacao: 'NC veda exploração comercial. Dar crédito (BY) é obrigatório, mas não anula a proibição.',
    },
    {
      id: 'q3',
      tipo: 'multipla',
      enunciado:
        'Um estúdio pagou uma única vez pela versão 2026 de um editor de áudio e pode usá-la sem prazo, sem mensalidade e sem direito às próximas versões. Que licença é essa?',
      opcoes: ['Uso temporário (SaaS)', 'Uso perpétuo', 'Domínio público', 'Copyleft'],
      gabarito: 1,
      explicacao: 'O pagamento único garante uso contínuo, sem prazo, daquela versão.',
    },
    {
      id: 'q4',
      tipo: 'pratica',
      enunciado:
        'Um designer editou as cores de ícones CC BY-SA 4.0 e vai publicá-los. Escreva as duas exigências que ele precisa cumprir.',
      aceitas: [
        'dar crédito ao autor e usar a mesma licença',
        'crédito ao autor e mesma licença',
        'dar crédito e publicar com a mesma licença',
        'crédito e mesma licença',
      ],
      gabaritoTexto: 'Dar crédito ao autor original (BY) e publicar a adaptação sob a mesma licença CC BY-SA 4.0 (SA).',
      explicacao: 'BY exige atribuição de autoria e SA exige compartilhar o derivado com licença idêntica.',
    },
  ],
  laboratorio: {
    tipo: '2d',
    nome: 'Lab 1.3',
    titulo: 'Auditoria de licenças',
    tarefa: 'Escolha o cenário, decida cada componente do projeto e execute a auditoria antes de publicar.',
  },
};

export const MODULO_2_2: Modulo = {
  id: 'lpoo-2-2',
  numero: '2.2',
  titulo: 'Laços de repetição e conversão de código',
  disciplinaId: 'lpoo',
  objetivo:
    'Construir laços PARA e ENQUANTO sem loop infinito e diferenciar compilação, interpretação, montagem e ligação.',
  versao: 1,
  aula: {
    unidades: [
      {
        titulo: 'Laço contado (PARA / for)',
        texto:
          'Em vez de repetir o mesmo comando várias vezes, usamos laços. O PARA serve quando já sabemos quantas vezes repetir. Ele tem início (contador), condição de parada e passo.',
        esquema: ['PARA i = 1 ATÉ 5', 'spawnarInimigo(i * 50)', 'FIM PARA'],
        destaque: 'O contador i cresce a cada volta até passar de 5, e o laço termina sozinho.',
      },
      {
        titulo: 'Laço condicional (ENQUANTO / while)',
        texto:
          'Quando não sabemos quantas repetições serão, usamos ENQUANTO: ele repete enquanto a condição for verdadeira. Se a variável testada nunca muda dentro do bloco, o programa trava num loop infinito.',
        destaque: 'Todo ENQUANTO precisa mudar, por dentro, a condição de parada.',
      },
      {
        titulo: 'Compilação vs. interpretação',
        texto:
          'O processador só entende código de máquina. Na compilação (C, C++), o compilador traduz o código inteiro antes de rodar. Na interpretação (Python, JavaScript), o interpretador traduz e executa linha por linha enquanto o programa roda.',
      },
      {
        titulo: 'Montagem e ligação',
        texto:
          'O montador (assembler) converte Assembly em código de máquina. O ligador (linker) junta os arquivos traduzidos e as bibliotecas externas num único executável.',
        esquema: ['Código-fonte', 'Compilador', 'Código objeto', 'Ligador', 'Executável'],
      },
    ],
  },
  questoes: [
    {
      id: 'q1',
      tipo: 'multipla',
      enunciado:
        'escudo = 30; ENQUANTO (escudo > 0) FAÇA exibir(escudo) FIM ENQUANTO. O jogo congela ao rodar esse trecho. Por quê?',
      opcoes: [
        'escudo deveria começar em zero',
        'O bloco não reduz escudo, e o laço nunca acaba',
        'ENQUANTO só aceita variáveis de texto',
        'Falta um SENÃO depois do FIM ENQUANTO',
      ],
      gabarito: 1,
      explicacao: 'escudo fica sempre em 30, então escudo > 0 nunca fica falso e o laço repete sem fim.',
    },
    {
      id: 'q2',
      tipo: 'multipla',
      enunciado: 'total = 0; PARA rodada = 1 ATÉ 4 PASSO 1 FAÇA total = total + (rodada * 10) FIM PARA. Quanto vale total no fim?',
      opcoes: ['40', '60', '100', '10'],
      gabarito: 2,
      explicacao: '10 + 20 + 30 + 40 = 100.',
    },
    {
      id: 'q3',
      tipo: 'multipla',
      enunciado:
        'Os módulos de um sistema em C++ já viraram código objeto e falta uni-los às bibliotecas de gráficos e rede num executável. Que etapa faz isso?',
      opcoes: ['Interpretação linha a linha', 'Ligação (linking)', 'Indentação automática', 'Declaração de variáveis'],
      gabarito: 1,
      explicacao: 'O ligador conecta os arquivos objeto às bibliotecas e gera o executável final.',
    },
    {
      id: 'q4',
      tipo: 'pratica',
      enunciado: 'Em PARA contador = 2 ATÉ 10 PASSO 2, quantas vezes o bloco roda? Digite só o número.',
      aceitas: ['5', 'cinco'],
      gabaritoTexto: '5',
      explicacao: 'O contador vale 2, 4, 6, 8 e 10: são 5 execuções.',
    },
  ],
  laboratorio: {
    tipo: '2d',
    nome: 'Lab 2.2',
    titulo: 'Esteira de execução',
    tarefa: 'Ajuste o laço PARA, corrija o loop infinito e monte a esteira de conversão até o executável.',
  },
};

export const MODULO_2_3: Modulo = {
  id: 'lpoo-2-3',
  numero: '2.3',
  titulo: 'Estruturas de dados lineares e associativas',
  disciplinaId: 'lpoo',
  objetivo:
    'Escolher e manipular vetores, matrizes, pilhas, filas e dicionários para organizar dados em memória em apps e jogos.',
  versao: 1,
  aula: {
    unidades: [
      {
        titulo: 'Vetores e matrizes',
        texto:
          'Um vetor guarda uma sequência de valores do mesmo tipo, acessados por índice (que costuma começar em 0). Uma matriz organiza os dados em linhas e colunas, como tabuleiros e mapas em grade.',
        esquema: ['inventario[1]', '"Poção"'],
      },
      {
        titulo: 'Pilhas (LIFO)',
        texto:
          'Na pilha, tudo entra e sai pelo topo: o último a entrar é o primeiro a sair. Exemplos: o Desfazer (Ctrl + Z), o histórico de telas e a pilha de chamadas de funções.',
        destaque: 'Não dá para tirar do meio sem antes tirar tudo o que está em cima.',
      },
      {
        titulo: 'Filas (FIFO)',
        texto:
          'Na fila, entra no fim e sai pelo início: o primeiro a entrar é o primeiro a sair. Aparece em filas de impressão, pacotes de rede e sincronização offline.',
        destaque: 'Pilha: entra e sai pelo topo. Fila: entra no fim, sai pelo início.',
      },
      {
        titulo: 'Registros e dicionários',
        texto:
          'Dicionários guardam pares chave e valor, e você busca pelo nome da chave, como jogador["vida"]. Registros agrupam atributos de tipos diferentes sob um nome, como nome, idade e ativo.',
      },
    ],
  },
  questoes: [
    {
      id: 'q1',
      tipo: 'multipla',
      enunciado:
        'Num editor de mapas, as ações vão para uma pilha: Criar parede, Inserir porta, Pintar chão, Colocar inimigo. Depois de dois Desfazer, qual ação fica no topo?',
      opcoes: ['Criar parede', 'Inserir porta', 'Pintar chão', 'Colocar inimigo'],
      gabarito: 1,
      explicacao: 'O 1º Desfazer tira Colocar inimigo; o 2º tira Pintar chão. Inserir porta fica no topo.',
    },
    {
      id: 'q2',
      tipo: 'multipla',
      enunciado:
        'Um app offline precisa enviar as respostas salvas na ordem em que foram feitas, da mais antiga para a mais nova. Que estrutura faz isso naturalmente?',
      opcoes: ['Pilha (LIFO)', 'Fila (FIFO)', 'Matriz fixa', 'Variável booleana'],
      gabarito: 1,
      explicacao: 'A fila processa primeiro o que entrou primeiro.',
    },
    {
      id: 'q3',
      tipo: 'multipla',
      enunciado: 'pontuacoes = [150, 320, 480, 90, 600], com índice a partir de 0. Que expressão devolve 480?',
      opcoes: ['pontuacoes[3]', 'pontuacoes[2]', 'pontuacoes[480]', 'pontuacoes[0]'],
      gabarito: 1,
      explicacao: '150 está no índice 0, 320 no 1 e 480 no 2.',
    },
    {
      id: 'q4',
      tipo: 'pratica',
      enunciado: 'statusJogador = {"nome": "Lucas", "nivel": 7, "moedas": 45}. Que valor volta em statusJogador["nivel"]? Digite só o valor.',
      aceitas: ['7', 'sete'],
      gabaritoTexto: '7',
      explicacao: 'O dicionário devolve o valor ligado à chave pedida.',
    },
  ],
  laboratorio: {
    tipo: '3d',
    nome: 'Lab 2.3',
    titulo: 'Armazém de dados',
    tarefa: 'Resgate o bloco preso na pilha, despache a fila na ordem certa e compare matriz e dicionário.',
  },
};

export const MODULOS: Modulo[] = [MODULO_1_1, MODULO_1_3, MODULO_2_2, MODULO_2_3];

/**
 * Situação inicial de cada pacote no aparelho (base e baixaInicial no protótipo):
 * estado de partida e % já baixado. O 2.3 chega baixando, como o módulo liberado depois pelo professor (push).
 */
export const PACOTES_INICIAIS: Record<string, { base: 'baixado' | 'verificado'; baixado: number }> = {
  'acso-1-1': { base: 'verificado', baixado: 100 },
  'acso-1-3': { base: 'baixado', baixado: 100 },
  'lpoo-2-2': { base: 'verificado', baixado: 100 },
  'lpoo-2-3': { base: 'baixado', baixado: 35 },
};
