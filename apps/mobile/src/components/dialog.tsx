import { Modal, View } from 'react-native';

import { useTheme } from '@/theme';

import { CheckerFill } from './pixel';
import { Text } from './text';

/** Janela modal: véu pontilhado de 4 px (h-scrim) + caixa (h-dialog). */
export function Dialog({
  visible,
  title,
  text,
  onRequestClose,
  children,
}: {
  visible: boolean;
  title: string;
  text?: string;
  onRequestClose: () => void;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const c = t.colors;
  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onRequestClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'center', padding: t.spacing[6] }}>
        {/* paper a 30% + quadriculado de ink, como color-mix + conic-gradient do DS */}
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.paper, opacity: 0.3 }} />
        <CheckerFill color={c.ink} />
        <View
          accessibilityViewIsModal
          style={{
            maxWidth: 480,
            alignSelf: 'center',
            width: '100%',
            gap: t.spacing[4],
            padding: t.spacing[6],
            backgroundColor: c.surface,
            borderWidth: t.border.strong,
            borderColor: c.ink,
            boxShadow: t.shadows.hard,
          }}
        >
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          {text ? <Text variant="body">{text}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: t.spacing[4] }}>
            {children}
          </View>
        </View>
      </View>
    </Modal>
  );
}
