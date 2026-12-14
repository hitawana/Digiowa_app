import { View } from 'react-native';

import { Screen, Segmented, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { fonteDislexiaCarregada, useTheme, useThemePrefs, type FontScaleName, type ThemeName } from '@/theme';

import { ChromeTela } from '../chrome';
import { Chave } from './chave';

/** Ajustes de leitura e tema (D7, D8, D12): tudo fica salvo no aparelho. */
export function Ajustes() {
  const t = useTheme();
  const { prefs, setPrefs } = useThemePrefs();
  const { prefsLab, setPrefsLab } = useEstadoApp();

  return (
    <Screen chrome={<ChromeTela rota="ajustes" />}>
      <Text variant="title" accessibilityRole="header">
        Ajustes
      </Text>
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="mono">Tamanho da letra</Text>
        <Segmented<FontScaleName>
          accessibilityLabel="Tamanho da letra"
          value={prefs.fonte}
          onChange={(fonte) => setPrefs({ fonte })}
          options={[
            { value: 'menor', label: 'Menor' },
            { value: 'grande', label: 'Grande' },
            { value: 'extra-grande', label: 'Extra' },
          ]}
        />
      </View>
      <Chave
        rotulo="Fonte para dislexia"
        ajuda={fonteDislexiaCarregada() ? 'OpenDyslexic, arquivo local' : 'Arquivo da fonte não carregou; segue a letra padrão'}
        valor={prefs.dislexia}
        onChange={(dislexia) => setPrefs({ dislexia })}
      />
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="mono">Contraste e cor</Text>
        <Segmented<ThemeName>
          accessibilityLabel="Contraste e cor"
          columns={2}
          value={prefs.tema}
          onChange={(tema) => setPrefs({ tema })}
          options={[
            { value: 'light', label: 'Padrão' },
            { value: 'alto-contraste', label: 'Alto contraste' },
            { value: 'daltonismo', label: 'Daltonismo' },
            { value: 'dark', label: 'Escuro (exp.)' },
          ]}
        />
      </View>
      <View>
        <Chave rotulo="Reduzir animações" valor={prefs.reduzir} onChange={(reduzir) => setPrefs({ reduzir })} />
        <Chave rotulo="Abrir Lab sempre em 2D" valor={prefsLab.lab2d} onChange={(lab2d) => setPrefsLab({ lab2d })} />
        <Chave
          rotulo="Usar setas no Lab 3D"
          ajuda="troca o joystick por setas"
          valor={prefsLab.setas3d}
          onChange={(setas3d) => setPrefsLab({ setas3d })}
        />
      </View>
    </Screen>
  );
}
