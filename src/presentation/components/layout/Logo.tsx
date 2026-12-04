import { cn } from '@shared/lib/cn';

const LOGO_SRC = '/assets/icons/logo.png';

interface LogoProps {
  size?: number;
  withText?: boolean;
  className?: string;
}

export function Logo({ size = 36, withText = true, className }: LogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src={LOGO_SRC}
        alt="Quizz+"
        width={size}
        height={size}
        className="shrink-0 object-contain"
        style={{ width: size, height: size }}
        draggable={false}
      />
      {withText ? (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="text-base font-black tracking-tight text-foreground">Quizz+</span>
          <span className="text-2xs font-bold uppercase tracking-[0.18em] text-muted">
            Backoffice
          </span>
        </span>
      ) : null}
    </div>
  );
}
