export default function Icon({ icon: IconComponent, size = 16, className }) {
  return (
    <IconComponent
      aria-hidden="true"
      className={className}
      focusable="false"
      size={size}
      strokeWidth={1.8}
    />
  );
}
