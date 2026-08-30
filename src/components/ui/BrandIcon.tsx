interface BrandIconProps {
  className?: string;
}

export function BrandIcon({ className = '' }: BrandIconProps) {
  return (
    <img
      className={`brand-icon${className ? ` ${className}` : ''}`}
      src={`${import.meta.env.BASE_URL}favicon.svg`}
      alt=""
      aria-hidden="true"
      draggable="false"
    />
  );
}
