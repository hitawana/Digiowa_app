import { View } from 'react-native';

import { useTheme } from '@/theme';

/** Fios do DS: hairline (lista/ficha), strong (contorno), rule (régua de título), heavy (masthead). */
export function Divider({ weight = 'hairline', soft }: { weight?: 'hairline' | 'strong' | 'rule' | 'heavy'; soft?: boolean }) {
  const t = useTheme();
  return (
    <View
      importantForAccessibility="no"
      style={{ height: t.border[weight], backgroundColor: soft ? t.colors.lineStrong : t.colors.ink, alignSelf: 'stretch' }}
    />
  );
}
