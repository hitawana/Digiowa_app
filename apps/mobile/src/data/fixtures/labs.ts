/**
 * Roteiro 2D leve de cada laboratório, resumido da Parte 3/4 de cada ../Modulos/*.md.
 * Cada etapa: o que fazer, o botão de ação e o que acontece (anunciado ao leitor de tela).
 */
export interface EtapaLab {
  titulo: string;
  acao: string;
  resultado: string;
}

export const ETAPAS_LAB: Record<string, EtapaLab[]> = {
  'acso-1-1': [
    { titulo: 'Ligar o computador', acao: 'Ligar energia', resultado: 'As trilhas acendem, o chip da BIOS/UEFI pisca verde no POST e o monitor mostra o SO.' },
    { titulo: 'Conectar o controle USB', acao: 'Conectar controle', resultado: 'Alerta âmbar: dispositivo genérico, sem resposta no jogo. Falta o driver.' },
    { titulo: 'Instalar o driver', acao: 'Instalar driver do controle', resultado: 'A linha controle → SO → app fica contínua. Botão A: o personagem pula.' },
    { titulo: 'Diagnóstico: monitor em "Adaptador básico"', acao: 'Atualizar driver de vídeo', resultado: 'A GPU ganha o driver e a imagem volta à resolução certa.' },
  ],
  'acso-1-3': [
    { titulo: 'Cenário A: jogo comercial de código fechado', acao: 'Escolher cenário A', resultado: '4 componentes para auditar: engine, biblioteca MIT, ícones CC BY e trilha CC BY-NC-ND.' },
    { titulo: 'Biblioteca de rede (MIT)', acao: 'Aprovar com aviso no README', resultado: 'Certo: a MIT aceita produto fechado se o aviso de autoria for mantido.' },
    { titulo: 'Trilha sonora (CC BY-NC-ND, editada)', acao: 'Bloquear e substituir', resultado: 'Certo: NC proíbe o jogo comercial e ND proíbe o corte no áudio.' },
    { titulo: 'Executar auditoria', acao: 'Executar auditoria', resultado: 'Pacote liberado para publicar, sem erros críticos.' },
  ],
  'lpoo-2-2': [
    { titulo: 'Laço PARA: início 1, limite 6, passo +1', acao: 'Executar tudo', resultado: 'i vai de 1 a 6: 6 caixas entregues, e o laço para sozinho.' },
    { titulo: 'Laço ENQUANTO travado (energia = 10)', acao: 'Testar código', resultado: 'CPU no limite: loop infinito detectado. Nada muda energia dentro do laço.' },
    { titulo: 'Corrigir o laço', acao: 'Inserir energia = energia - 2', resultado: 'energia cai 10, 8, 6, 4, 2, 0 e o laço termina.' },
    { titulo: 'Esteira de conversão', acao: 'Montar compilador → objeto → ligador', resultado: 'Executável final gerado.' },
  ],
  'lpoo-2-3': [
    { titulo: 'Pilha: o bloco azul está na base', acao: 'Retirar o topo duas vezes', resultado: 'Saem vermelho e amarelo (LIFO). Agora o azul pode sair.' },
    { titulo: 'Fila: despachar os pacotes', acao: 'Despachar pelo início', resultado: 'O primeiro pacote a entrar é o primeiro a sair (FIFO).' },
    { titulo: 'Matriz 3 × 3 vs. dicionário', acao: 'Buscar pela chave', resultado: 'O dicionário acha o item pelo nome, sem percorrer linhas e colunas.' },
  ],
};
