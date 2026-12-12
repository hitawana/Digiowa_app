import type { EstadoDoModulo } from '@digiowa/contract';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, View } from 'react-native';

import { Button, Label, Screen, Text } from '@/components';
import { estadoDe, FILTROS, ROTULO_ESTADO } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { catalogo } from '@/data/repositorio';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';
import { ListaModulos } from '../modulo-comum';
import { CardDestaque } from './card-destaque';
import { MenuLateral } from './menu';

type Filtro = 'todos' | EstadoDoModulo;

/** Início: filtro por estado (D3) + módulo a fazer em destaque + histórico. */
export function Inicio() {
  const t = useTheme();
  const c = t.colors;
  const { dados, baixas } = useEstadoApp();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [menu, setMenu] = useState(false);

  const cont: Record<Filtro, number> = { todos: catalogo().length, baixado: 0, verificado: 0, concluido: 0, enviado: 0 };
  catalogo().forEach((m) => cont[estadoDe(m, dados)]++);
  const visiveis = catalogo().filter((m) => filtro === 'todos' || estadoDe(m, dados) === filtro);
  // Destaque: o módulo iniciado e não finalizado; senão, o primeiro novo já baixado.
  const naoFeitos = visiveis.filter((m) => !dados.progresso[m.id]?.fim);
  const aFazer =
    naoFeitos.find((m) => dados.progresso[m.id]) ?? naoFeitos.find((m) => (baixas[m.id] ?? 100) >= 100) ?? naoFeitos[0];
  const resto = visiveis.filter((m) => m !== aFazer);

  const escolher = (f: Filtro) => {
    setFiltro(f);
    AccessibilityInfo.announceForAccessibility(`Filtro: ${f === 'todos' ? 'Todos' : ROTULO_ESTADO[f]}`);
  };

  return (
    <Screen chrome={<ChromeTela rota="inicio" onMenu={() => setMenu(true)} />}>
      <View style={{ gap: t.spacing[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: t.spacing[3] }}>
          <Text variant="title" accessibilityRole="header">
            Módulos
          </Text>
          {filtro !== 'todos' && <Button title="Limpar filtro" variant="link" onPress={() => setFiltro('todos')} />}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Filtrar por estado"
          style={{ borderBottomWidth: t.border.hairline, borderBottomColor: c.lineStrong, flexGrow: 0 }}
        >
          {FILTROS.map((f) => {
            const ativo = filtro === f;
            const rotulo = f === 'todos' ? 'Todos' : ROTULO_ESTADO[f];
            return (
              <Pressable
                key={f}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                accessibilityLabel={`${rotulo}, ${cont[f]}`}
                onPress={() => escolher(f)}
                style={{
                  minHeight: t.touchMin,
                  justifyContent: 'center',
                  paddingHorizontal: t.spacing[3],
                  borderBottomWidth: t.border.rule,
                  borderBottomColor: ativo ? c.accent : 'transparent',
                }}
              >
                <Text variant="monoStrong" style={{ color: ativo ? c.ink : c.inkSoft }}>
                  {rotulo}
                  <Text variant="mono" style={{ color: ativo ? c.ink : c.inkSoft }}>{` ${cont[f]}`}</Text>
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {aFazer && <CardDestaque m={aFazer} />}

      <View style={{ gap: t.spacing[3] }}>
        <Label>Histórico</Label>
        {resto.length ? (
          <ListaModulos mods={resto} />
        ) : !aFazer ? (
          <Text variant="body">Nenhum módulo neste estado.</Text>
        ) : (
          <Text variant="small">Nada no histórico.</Text>
        )}
      </View>

      <MenuLateral aberto={menu} onFechar={() => setMenu(false)} />
    </Screen>
  );
}
