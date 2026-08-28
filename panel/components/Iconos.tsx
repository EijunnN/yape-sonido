/**
 * Iconos dibujados a mano en una sola gramática: trazo de 1.5, extremos rectos, sin relleno.
 * Deliberadamente pocos — este panel se lee con números y tintas, no con pictogramas.
 */

type Props = { className?: string; size?: number }

function Svg({ children, className, size = 16 }: Props & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function IconoBuscar(props: Props) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6" />
      <path d="M15.5 15.5 20 20" />
    </Svg>
  )
}

export function IconoTelefono(props: Props) {
  return (
    <Svg {...props}>
      <rect x="7" y="3" width="10" height="18" />
      <path d="M10.5 18h3" />
    </Svg>
  )
}

/**
 * Señal perdida: las barras de cobertura tachadas.
 *
 * El teléfono tachado no se leía a 12px — la silueta y la diagonal se confundían. Las
 * barras decrecientes sí, porque su contorno sigue siendo reconocible al mínimo tamaño.
 */
export function IconoSinSenal(props: Props) {
  return (
    <Svg {...props}>
      <path d="M4 20v-4" />
      <path d="M10 20v-8" />
      <path d="M16 20v-6" />
      <path d="M3 4l18 16" />
    </Svg>
  )
}

export function IconoFlechaIzq(props: Props) {
  return (
    <Svg {...props}>
      <path d="M14 5l-7 7 7 7" />
    </Svg>
  )
}

export function IconoFlechaDer(props: Props) {
  return (
    <Svg {...props}>
      <path d="M10 5l7 7-7 7" />
    </Svg>
  )
}

export function IconoCalendario(props: Props) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="16" />
      <path d="M3 10h18" />
      <path d="M8 3v4" />
      <path d="M16 3v4" />
    </Svg>
  )
}

export function IconoAviso(props: Props) {
  return (
    <Svg {...props}>
      <path d="M12 4 3 20h18L12 4z" />
      <path d="M12 10v4" />
      <path d="M12 17h.01" />
    </Svg>
  )
}
