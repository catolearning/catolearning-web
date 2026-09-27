import Link from 'next/link';
import type { ComponentProps } from 'react';
import cx from '@/shared/lib/cx';
import styles from './Button.module.css';

interface ButtonStyleProps {
  variant?: 'primary' | 'danger' | 'secondary' | 'ghost' | 'dashed';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

type ButtonProps = ButtonStyleProps & ((ComponentProps<'button'> & { href?: undefined }) | (ComponentProps<typeof Link> & { href: string }));

// Shared action button. Renders a next/link <Link> when given `href`,
// otherwise a <button> (type="button" unless overridden, so it never
// submits a surrounding form by accident).
export default function Button({ variant = 'primary', size = 'md', fullWidth = false, className, ...rest }: ButtonProps) {
  const classes = cx(styles.button, styles[variant], styles[size], fullWidth && styles.fullWidth, className);

  if (rest.href !== undefined) return <Link className={classes} {...rest} />;
  const { type = 'button', ...buttonProps } = rest as ComponentProps<'button'>;
  return <button type={type} className={classes} {...buttonProps} />;
}
