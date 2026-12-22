import type { ModuloNoAparelho as Modulo } from '@digiowa/contract';
import { View } from 'react-native';

import { Bar, Button, Card, CardBody, CardHeader, CardTitle, Meta, Progress, Text } from '@/components';
import { disciplinaDe, pendenciasDoModulo, statusCard, tiposTexto } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

import { useAbrirModulo } from '../modulo-comum';

/** Card do módulo a fazer: Disciplina • status · número · título · tipos · progresso · ação. */
export function CardDestaque({ m }: { m: Modulo }) {
  const t = useTheme();
  const { dados, baixas, falhas, rede, baixarDeNovo } = useEstadoApp();
  const abrir = useAbrirModulo();
  const pct = baixas[m.id] ?? 100;
  const st = statusCard(m, dados, pct, rede, falhas[m.id]);
  const p = dados.progresso[m.id];
  const emAndamento = !!p && !p.fim;
  const total = m.aula?.unidades.length ?? 0;
  const feito = p ? Math.min(p.unidade + (p.unidade > 0 ? 1 : 0), total) : 0;
  const np = pendenciasDoModulo(dados, m.id);

  return (
    <Card trilho>
      <CardHeader>
        <Meta items={[disciplinaDe(m).sigla, st.rotulo]} variant="monoStrong" colors={[t.status.disc, t.colors.ink]} />
        <Text variant="mono" tone="inkSoft">{`Módulo ${m.numero}`}</Text>
      </CardHeader>
      <CardBody>
        {pct < 100 && <Bar value={pct} label="Download do módulo" />}
        <CardTitle>{m.titulo}</CardTitle>
        <Meta items={tiposTexto(m)} />
        {emAndamento && total > 0 && <Progress total={total} done={feito} label={`Aula ${feito}/${total}`} />}
        {emAndamento && np > 0 && (
          <Text variant="small">{`${np} pendente${np > 1 ? 's' : ''} de envio`}</Text>
        )}
        <View style={{ paddingTop: t.spacing[2] }}>
          {falhas[m.id] === 'pacote' ? (
            <>
              <Text variant="small">O pacote chegou com erro e não foi aberto. Peça de novo ao servidor.</Text>
              <Button title="Baixar de novo" variant="primary" full disabled={rede === 'offline'} onPress={() => baixarDeNovo(m.id)} />
            </>
          ) : pct < 100 ? (
            <Button title={rede === 'offline' ? 'Aguardando internet' : 'Baixando…'} variant="primary" full disabled />
          ) : (
            <Button title={p ? 'Continuar' : 'Abrir módulo'} variant="primary" full onPress={() => abrir(m)} />
          )}
        </View>
      </CardBody>
    </Card>
  );
}
