import { validarModulo, type Modulo, type PacoteModulo, type Questao } from '@digiowa/contract';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Meta, Notice, Screen, Segmented, StateBlock, Text, TextField } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { escolherFotoDaGaleria } from '@/data/foto';
import { useDadosProf, useProfessor } from '@/data/professor';
import { apagarRascunho, lerRascunho, salvarRascunho } from '@/data/rascunhos';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';
import { AvisoRede } from './comum';
import { locaisDe, FotoDaUnidade } from './foto-unidade';

/** Limite do pacote na API (apps/api: POST /pacotes). */
const LIMITE_PACOTE = 5_000_000;

const LETRAS = 'ABCDEFGH';
const copia = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const vazio = (s: string | undefined) => !s || !s.trim();

/** Primeiro campo que falta, na ordem da tela (mensagem curta para o professor). */
function falta(m: Modulo): string {
  if (vazio(m.titulo)) return 'Informe o título do módulo.';
  if (m.aula?.unidades.some((u) => vazio(u.titulo) || vazio(u.texto))) return 'Preencha título e texto de todas as unidades.';
  if (m.aula?.unidades.some((u) => u.imagem && vazio(u.imagem.descricao))) return 'Escreva a descrição de cada foto.';
  for (const [i, q] of m.questoes.entries()) {
    if (vazio(q.enunciado)) return `Preencha o enunciado da questão ${i + 1}.`;
    if (q.tipo === 'multipla' && q.opcoes.some(vazio)) return `Preencha todas as alternativas da questão ${i + 1}.`;
    if (q.tipo === 'foto' && vazio(q.criterio)) return `Escreva o que você confere na foto da questão ${i + 1}.`;
    if (q.tipo === 'pratica' && (vazio(q.gabaritoTexto) || !q.aceitas.some((a) => !vazio(a)))) return `Preencha gabarito e respostas aceitas da questão ${i + 1}.`;
  }
  return '';
}

/** Limpa o que o formulário guarda "cru" (respostas aceitas com espaços e vazias). */
function finalizar(m: Modulo, versao: number): Modulo {
  const f = copia(m);
  f.versao = versao;
  f.questoes = f.questoes.map((q) => (q.tipo === 'pratica' ? { ...q, aceitas: q.aceitas.map((a) => a.trim()).filter(Boolean) } : q));
  return f;
}

/**
 * P5 · Editar módulo (L2): texto da Aula, enunciados, alternativas e gabarito.
 * Rascunho só no aparelho; enviar publica a versão seguinte (pacote com hash, validado pelo contrato).
 */
export function EditarModulo() {
  const t = useTheme();
  const { rede } = useEstadoApp();
  const { api } = useProfessor();
  const { modulo: moduloId, versao: v } = useLocalSearchParams<{ modulo: string; versao: string }>();
  const publicada = Number(v) || 1;
  const rascunho = moduloId ? lerRascunho(moduloId) : null;
  const pacote = useDadosProf<PacoteModulo>(!rascunho && moduloId ? `/pacotes/${encodeURIComponent(moduloId)}/${publicada}.json` : null);
  const [m, setM] = useState<Modulo | null>(() => (rascunho ? copia(rascunho.modulo) : null));
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const offline = rede === 'offline';
  const proxima = publicada + 1;

  useEffect(() => {
    if (!m && pacote.dados?.conteudo) setM(copia(pacote.dados.conteudo));
  }, [m, pacote.dados]);

  const mudar = (fn: (d: Modulo) => void) =>
    setM((atual) => {
      if (!atual) return atual;
      const d = copia(atual);
      fn(d);
      return d;
    });
  const mudarQuestao = (i: number, fn: (q: Questao) => void) => mudar((d) => fn(d.questoes[i]));

  const adicionarFoto = async (i: number) => {
    setErro('');
    const f = await escolherFotoDaGaleria();
    if (!f) return;
    if (!f.ok) return setErro(f.erro);
    mudar((d) => {
      const un = d.aula!.unidades[i];
      un.imagem = { dados: f.dados, descricao: '', posicao: locaisDe(un)[1] };
    });
    AccessibilityInfo.announceForAccessibility('Foto adicionada. Escreva a descrição e escolha o local.');
  };

  const salvar = () => {
    if (!m || !moduloId) return;
    salvarRascunho(moduloId, { modulo: m, base: rascunho?.base ?? publicada, salvoEm: new Date().toISOString() });
    AccessibilityInfo.announceForAccessibility('Rascunho salvo no aparelho.');
    router.back();
  };

  const enviar = async () => {
    if (!m || !moduloId || enviando) return;
    const msg = falta(m);
    if (msg) return setErro(msg);
    const novo = finalizar(m, proxima);
    const ok = validarModulo(novo);
    if (!ok.ok) return setErro(`Conteúdo fora do contrato: ${ok.erros[0]}.`);
    setErro('');
    setEnviando(true);
    try {
      const corpo: PacoteModulo = { manifesto: { formato: 1, modulo_id: novo.id, versao: novo.versao }, conteudo: novo };
      if (JSON.stringify(corpo).length > LIMITE_PACOTE) {
        setErro('O módulo passou de 5 MB com as fotos. Remova ou troque uma foto.');
        return;
      }
      await api('POST', '/pacotes', corpo);
      apagarRascunho(moduloId);
      AccessibilityInfo.announceForAccessibility(`Versão ${proxima} enviada. Libere para a turma em Módulos.`);
      router.back();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  if (!m) {
    return (
      <Screen chrome={<ChromeTela rota="prof-editar" />}>
        <StateBlock
          head="Editar"
          variant={pacote.erro ? 'error' : 'default'}
          text={pacote.carregando ? 'Carregando o módulo…' : offline ? 'Sem conexão. Abra o módulo com internet uma vez para editar.' : (pacote.erro ?? 'Módulo não encontrado.')}
        />
      </Screen>
    );
  }

  return (
    <Screen chrome={<ChromeTela rota="prof-editar" />} keyboardShouldPersistTaps="handled">
      <View style={{ gap: t.spacing[2] }}>
        <Meta items={[`Módulo ${m.numero}`, `v${publicada}`]} />
        <Text variant="title" accessibilityRole="header">
          Editar
        </Text>
      </View>
      {rascunho && rascunho.base < publicada ? (
        <Notice title="Rascunho antigo">{`Este rascunho partiu da v${rascunho.base}. A versão publicada agora é a v${publicada}.`}</Notice>
      ) : null}

      <TextField label="Título" value={m.titulo} onChangeText={(x) => mudar((d) => void (d.titulo = x))} />

      {m.aula?.unidades.map((u, i) => (
        <View key={i} style={{ gap: t.spacing[3] }}>
          <Text variant="label" accessibilityRole="header">{`Aula · unidade ${i + 1}`}</Text>
          <TextField label="Título da unidade" accessibilityLabel={`Título da unidade ${i + 1}`} value={u.titulo} onChangeText={(x) => mudar((d) => void (d.aula!.unidades[i].titulo = x))} />
          <TextField label="Texto" accessibilityLabel={`Texto da unidade ${i + 1}`} multiline value={u.texto} onChangeText={(x) => mudar((d) => void (d.aula!.unidades[i].texto = x))} />
          {u.imagem ? (
            <FotoDaUnidade
              u={{ ...u, imagem: u.imagem }}
              n={i + 1}
              onMudar={(im) => mudar((d) => void (d.aula!.unidades[i].imagem = im))}
              onRemover={() => {
                mudar((d) => void delete d.aula!.unidades[i].imagem);
                AccessibilityInfo.announceForAccessibility('Foto removida.');
              }}
            />
          ) : (
            <Button title={`Adicionar foto à unidade ${i + 1}`} variant="secondary" full onPress={() => adicionarFoto(i)} />
          )}
        </View>
      ))}

      {m.questoes.map((q, i) => (
        <View key={q.id} style={{ gap: t.spacing[3] }}>
          <Text variant="label" accessibilityRole="header">{`Questão ${i + 1} · ${q.tipo === 'multipla' ? 'múltipla escolha' : q.tipo === 'foto' ? 'foto' : 'resposta curta'}`}</Text>
          <TextField label="Enunciado" accessibilityLabel={`Enunciado da questão ${i + 1}`} multiline value={q.enunciado} onChangeText={(x) => mudarQuestao(i, (d) => void (d.enunciado = x))} />
          {q.tipo === 'multipla' ? (
            <>
              {q.opcoes.map((o, j) => (
                <TextField
                  key={j}
                  label={`Alternativa ${LETRAS[j]}`}
                  accessibilityLabel={`Questão ${i + 1}, alternativa ${LETRAS[j]}`}
                  value={o}
                  onChangeText={(x) => mudarQuestao(i, (d) => void ((d as typeof q).opcoes[j] = x))}
                />
              ))}
              <Text variant="label">Resposta correta</Text>
              <Segmented
                accessibilityLabel={`Resposta correta da questão ${i + 1}`}
                columns={q.opcoes.length}
                value={String(q.gabarito)}
                options={q.opcoes.map((_, j) => ({ value: String(j), label: LETRAS[j] }))}
                onChange={(x) => {
                  mudarQuestao(i, (d) => void ((d as typeof q).gabarito = Number(x)));
                  AccessibilityInfo.announceForAccessibility(`Correta: alternativa ${LETRAS[Number(x)]}.`);
                }}
              />
            </>
          ) : q.tipo === 'foto' ? (
            <TextField
              label="O que você confere na foto"
              accessibilityLabel={`O que você confere na foto da questão ${i + 1}`}
              multiline
              value={q.criterio}
              onChangeText={(x) => mudarQuestao(i, (d) => void ((d as typeof q).criterio = x))}
            />
          ) : (
            <>
              <TextField label="Gabarito mostrado ao aluno" accessibilityLabel={`Gabarito da questão ${i + 1}`} value={q.gabaritoTexto} onChangeText={(x) => mudarQuestao(i, (d) => void ((d as typeof q).gabaritoTexto = x))} />
              <TextField
                label="Respostas aceitas (separe com ;)"
                accessibilityLabel={`Respostas aceitas da questão ${i + 1}, separe com ponto e vírgula`}
                value={q.aceitas.join(';')}
                onChangeText={(x) => mudarQuestao(i, (d) => void ((d as typeof q).aceitas = x.split(';')))}
              />
            </>
          )}
        </View>
      ))}

      <Notice title="Fora deste editor">O Laboratório não é editado aqui.</Notice>
      {erro ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {`! ${erro}`}
        </Text>
      ) : null}
      <AvisoRede acao="Enviar nova versão" atualizadoEm={null} visivel={offline} />
      <Button title="Salvar para editar depois" variant="secondary" full onPress={salvar} />
      <Button title={`Enviar nova versão (v${proxima})`} full loading={enviando} disabled={offline} onPress={enviar} />
    </Screen>
  );
}
