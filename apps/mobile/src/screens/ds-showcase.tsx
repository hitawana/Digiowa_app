import { useState } from 'react';
import { View } from 'react-native';

import {
  AppBar,
  Bar,
  Button,
  ButtonPair,
  Card,
  CardActions,
  CardBody,
  CardHeader,
  CardTitle,
  CircleButton,
  ConnectionBar,
  Dialog,
  Divider,
  IconButton,
  Label,
  Mark,
  Meta,
  Notice,
  PixelText,
  Progress,
  RoundButton,
  Screen,
  Segmented,
  StateBlock,
  Status,
  Text,
  TextField,
  type Rede,
} from '@/components';
import { useTheme, useThemePrefs, type ButtonFill, type FontScaleName, type ThemeName } from '@/theme';

/**
 * Vitrine provisória do DS (Fase 1): componentes base montados como nas telas do
 * protótipo final, com os ajustes de tema e letra da tela Ajustes.
 */
export function DsShowcase() {
  const t = useTheme();
  const { prefs, setPrefs } = useThemePrefs();
  const [rede, setRede] = useState<Rede>('offline');
  const [dialogo, setDialogo] = useState(false);
  const [mat, setMat] = useState('');
  const S = t.layout;

  const redeTexto = { offline: 'Offline · salvo no aparelho', online: 'Online', instavel: 'Instável' }[rede];

  return (
    <Screen
      tab="ACS 1.1"
      chrome={
        <>
          <ConnectionBar rede={rede} texto={redeTexto} pendentes={2} onPressPendentes={() => setDialogo(true)} />
          <AppBar
            title="Digiowa"
            left={<IconButton icon="menu" accessibilityLabel="Abrir menu" />}
            right={<IconButton label="Aa" accessibilityLabel="Ajustes de leitura e tema" />}
          />
        </>
      }
      contentContainerStyle={{ paddingRight: S.telaMargem }}
    >
      {/* Apresentação: nome + assinatura em fonte pixelada */}
      <View style={{ gap: S.ritmoBloco, alignItems: 'center' }}>
        <Text variant="appName" accessibilityRole="header" style={{ textAlign: 'center' }}>
          Digiowa
        </Text>
        <PixelText text="Ensino Técnico TI" />
      </View>
      <Divider weight="heavy" />

      <View style={{ gap: S.ritmoItem }}>
        <Label>Ajustes</Label>
        <Text variant="mono" tone="inkSoft">
          Tema
        </Text>
        <Segmented<ThemeName>
          accessibilityLabel="Tema"
          columns={2}
          value={prefs.tema}
          onChange={(v) => setPrefs({ tema: v })}
          options={[
            { value: 'light', label: 'Padrão' },
            { value: 'alto-contraste', label: 'Alto contraste' },
            { value: 'daltonismo', label: 'Daltonismo' },
            { value: 'dark', label: 'Escuro' },
          ]}
        />
        <Text variant="mono" tone="inkSoft">
          Tamanho da letra
        </Text>
        <Segmented<FontScaleName>
          accessibilityLabel="Tamanho da letra"
          value={prefs.fonte}
          onChange={(v) => setPrefs({ fonte: v })}
          options={[
            { value: 'menor', label: 'Menor' },
            { value: 'grande', label: 'Grande' },
            { value: 'extra-grande', label: 'Extra' },
          ]}
        />
        <Text variant="mono" tone="inkSoft">
          Cor do botão (em aberto)
        </Text>
        <Segmented<ButtonFill>
          accessibilityLabel="Cor do botão"
          value={prefs.botao}
          onChange={(v) => setPrefs({ botao: v, marca: v })}
          options={[
            { value: 'granulado', label: 'Granulado' },
            { value: 'marrom', label: 'Marrom' },
            { value: 'gradiente', label: 'Gradiente' },
          ]}
        />
        <Text variant="mono" tone="inkSoft">
          Rede
        </Text>
        <Segmented<Rede>
          accessibilityLabel="Rede"
          uppercase
          value={rede}
          onChange={setRede}
          options={[
            { value: 'offline', label: 'Offline' },
            { value: 'online', label: 'Online' },
            { value: 'instavel', label: 'Instável' },
          ]}
        />
      </View>

      {/* Card de módulo: Disciplina • status · título · tipos · ação */}
      <Card trilho>
        <CardHeader>
          <Meta variant="monoStrong" items={['Arq. Computadores', 'Baixado']} colors={[t.status.disc, t.colors.ink]} />
          <Text variant="mono" style={{ flexShrink: 0 }}>
            Módulo 1.1
          </Text>
        </CardHeader>
        <CardBody>
          <CardTitle>Camadas do sistema</CardTitle>
          <Meta items={['Texto', 'Questões', 'Laboratório']} />
          <Progress total={5} done={2} label="Aula 2/5" />
          <CardActions>
            <Button title="Continuar" variant="primary" full style={{ marginRight: 0 }} />
          </CardActions>
        </CardBody>
      </Card>

      <View style={{ gap: S.ritmoItem }}>
        <Label>Estados do módulo</Label>
        <Status kind="baixado">Baixado</Status>
        <Status kind="verificado">Verificado</Status>
        <Status kind="concluido">Concluído</Status>
        <Status kind="enviado">Enviado</Status>
        <Status kind="errada">Errada</Status>
      </View>

      <View style={{ gap: S.ritmoBloco }}>
        <Label>Botões</Label>
        <Button title="Abrir módulo" variant="primary" full />
        <Button title="Salvar e sair" full />
        <Button title="Baixando" variant="primary" loading full />
        <Button title="Aguardando internet" variant="primary" disabled full />
        <ButtonPair first={{ title: 'Anterior', disabled: true }} second={{ title: 'Próxima' }} />
        <Button title="Abrir diálogo de envio" variant="link" onPress={() => setDialogo(true)} />
        <RoundButton title="Começar" />
        <CircleButton accessibilityLabel="Entrar" />
      </View>

      <View style={{ gap: S.ritmoBloco }}>
        <Label>Download</Label>
        <Bar value={60} label="Download do módulo" />
      </View>

      <Notice title="Sem conexão">O módulo continua disponível. O envio das respostas fica na fila.</Notice>

      <Text variant="body">
        Ligue o <Mark>terminal positivo</Mark> ao resistor.
      </Text>

      <TextField label="Matrícula" prefix="JDI-" code value={mat} onChangeText={setMat} help="Número que o professor passou." keyboardType="number-pad" />
      <TextField label="Código da turma" error="Código não encontrado." defaultValue="ABC" />
      <TextField label="Escola" disabled defaultValue="Definida pelo professor" />

      <StateBlock head="Nada por aqui" title="Sem módulos" text="Quando o professor liberar um módulo, ele aparece aqui." />
      <StateBlock variant="error" head="Erro" title="Falha no download" text="O pacote veio incompleto.">
        <Button title="Tentar de novo" variant="primary" />
      </StateBlock>
      <StateBlock variant="success" head="Pronto" title="Módulo salvo" />

      <Dialog visible={dialogo} title="Enviando" text="Não feche a tela." onRequestClose={() => setDialogo(false)}>
        <View style={{ alignSelf: 'stretch', flexBasis: '100%' }}>
          <Bar value={40} kind="envio" label="Progresso do envio" />
        </View>
        <Button title="Fechar" onPress={() => setDialogo(false)} />
      </Dialog>
    </Screen>
  );
}
