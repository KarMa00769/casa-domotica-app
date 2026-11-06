import { Text, type TextProps, StyleSheet } from 'react-native';
import { tokens } from '../theme/tokens';

export type ThemedTextProps = TextProps & {
  variant?: 'title' | 'body' | 'small' | 'caption';
  color?: 'primary' | 'secondary' | 'action' | 'error';
};

export function ThemedText({ variant = 'body', color = 'primary', style, ...rest }: ThemedTextProps) {
  return (
    <Text
      style={[
        styles.base,
        styles[variant],
        { color: color === 'action' ? tokens.colors.action : (tokens.colors[`${color}Text`] ?? tokens.colors.primaryText) },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: 'System',
  },
  title: {
    fontSize: tokens.typography.title,
    fontWeight: '700',
    lineHeight: 36,
  },
  body: {
    fontSize: tokens.typography.body,
    lineHeight: 24,
  },
  small: {
    fontSize: tokens.typography.small,
    lineHeight: 20,
  },
  caption: {
    fontSize: tokens.typography.caption,
    lineHeight: 16,
  },
});
