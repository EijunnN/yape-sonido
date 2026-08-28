---
name: Panel de Cobros
description: El registro de cobros con la gramática del papel moneda
colors:
  tinta: "#10242b"
  tinta-media: "#46595e"
  tinta-tenue: "#56656a"
  papel: "#e7e8e0"
  papel-alto: "#f2f3ec"
  papel-hundido: "#dcded3"
  denom-verde: "#12654a"
  denom-naranja: "#b1521c"
  denom-azul: "#1f4e87"
  denom-rosa: "#98325c"
  denom-violeta: "#4b3b86"
  denom-cian: "#0d5f68"
typography:
  display:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 13vw, 5rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.035em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.025em"
  serie:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "0.625rem"
    fontWeight: 400
    letterSpacing: "0.08em"
  microtexto:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "5px"
    lineHeight: 1
    letterSpacing: "0.32em"
rounded:
  none: "0px"
  sm: "2px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "36px"
components:
  button-primary:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.papel-alto}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
    typography: "{typography.label}"
  button-secondary:
    backgroundColor: "{colors.papel-alto}"
    textColor: "{colors.tinta-media}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
    typography: "{typography.label}"
  button-destructive:
    backgroundColor: "{colors.denom-naranja}"
    textColor: "{colors.papel-alto}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
    typography: "{typography.label}"
  input-field:
    backgroundColor: "{colors.papel-alto}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
    typography: "{typography.body}"
  cedula:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.papel-alto}"
    rounded: "{rounded.none}"
    padding: "28px 24px"
  fila-cobro:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.none}"
    padding: "10px 0"
---

# Design System: Panel de Cobros

## Overview

**Creative North Star: "La Emisión del Día"**

Cada jornada del negocio es una emisión de valor: se abre con una serie, acumula cobros
numerados en correlativo y se cierra con un total. El sistema toma su gramática del papel
moneda peruano —papel de seguridad, tinta calcográfica, guilloche, numeración seriada,
microtexto— y la usa donde significa algo, nunca como decorado. El total del día se imprime
en negativo sobre tinta profunda, como el reverso de un billete; todo lo demás vive sobre
papel, en silencio, para que la cifra sea siempre lo primero que el ojo encuentra.

La densidad es alta por obligación: un negocio registra más de 150 cobros diarios y el panel
se consulta de pie, en un celular, con una mano. Eso empuja el sistema hacia filetes finos,
listas sin contenedor y cifras de ancho fijo, y lo aleja de las tarjetas, los iconos grandes
y el aire decorativo. El único momento de ornamento —la roseta de guilloche— está confinado
a la cédula del día y cede siempre ante cualquier palabra.

El sistema rechaza dos cosas de forma explícita: parecerse a la app de terceros de la que
provienen los datos (nada de morado de marca ajena), y presentar un número como cerrado
cuando no lo está. La honestidad sobre los datos que faltan es material de diseño aquí, no
una nota al pie.

**Key Characteristics:**
- Papel de seguridad frío como suelo; tinta profunda reservada a la emisión del día
- Cifras monoespaciadas en columna, siempre alineadas por dígito
- Filetes y filetes dobles en lugar de tarjetas y bordes de tabla
- Numeración seriada real: serie del día, correlativo por cobro, código de seguridad
- Sin sombras: nada levita sobre el papel
- Un solo movimiento en toda la interfaz

## Colors

Una paleta de dos materiales —papel y tinta— con seis tintas de denominación que solo
aparecen para identificar de qué teléfono viene el dinero.

### Primary
- **Tinta Calcográfica** (`#10242b`): el azul-petróleo del grabado. Fondo de la cédula del
  día, botones primarios, texto principal sobre papel y el talón del día activo. Es el color
  que dice "esto es un documento de valor".

### Secondary
- **Verde de Diez** (`#12654a`), **Naranja de Veinte** (`#b1521c`), **Azul de Cincuenta**
  (`#1f4e87`), **Rosa de Doscientos** (`#98325c`), **Violeta de Emisión** (`#4b3b86`),
  **Cian de Emisión** (`#0d5f68`): las seis tintas de denominación. Se asignan a cada
  teléfono por orden de alta —nunca por hash— y aparecen exclusivamente como filete vertical
  de 3px junto al cobro, el chip de filtro y la fila de emisión.
- El **Naranja de Veinte** tiene un segundo trabajo, y solo uno: señalar que falta algo
  —teléfono sin señal, sello de emisión incompleta, confirmación destructiva—.

### Neutral
- **Papel de Seguridad** (`#e7e8e0`): el suelo de toda la interfaz. Crudo con tinte frío,
  jamás crema cálida.
- **Papel Alto** (`#f2f3ec`): superficies que se levantan del suelo sin sombra —filas de
  lista, campos, talones inactivos—.
- **Papel Hundido** (`#dcded3`): estado hover de esas mismas superficies.
- **Tinta Media** (`#46595e`): texto secundario y rótulos de sección.
- **Tinta Tenue** (`#56656a`): texto terciario y marcadores de posición. Su valor está fijado
  para alcanzar 4.5:1 sobre papel alto; no aclararlo.

### Named Rules
**La Regla de las Dos Materias.** Solo existen papel y tinta. Un color de denominación que
aparezca como fondo de una superficie está fuera del sistema: las tintas identifican, no
decoran.

**La Regla del Naranja Único.** El naranja de denominación nunca celebra ni destaca algo
bueno. Si aparece, algo falta o algo se va a perder.

## Typography

**Display Font:** Archivo (con ui-sans-serif, system-ui)
**Body Font:** Public Sans (con ui-sans-serif, system-ui)
**Label/Mono Font:** Courier Prime (con ui-monospace)

**Character:** Archivo aporta la contundencia industrial de una denominación impresa; Public
Sans, la neutralidad institucional de un documento oficial que se lee a 13px bajo mala luz;
Courier Prime, la numeración de máquina de un impreso de valor. Las tres son caras de
trabajo, no de exhibición: en un panel que se consulta cien veces al día, la personalidad la
pone la composición y la cifra, no un rasgo caligráfico.

### Hierarchy
- **Display** (800, `clamp(2.75rem, 13vw, 5rem)`, 1, `-0.035em`, tabular): el total de la
  emisión. Solo hay uno por pantalla.
- **Headline** (800, 1.875rem, 1): título de página y código de emparejamiento.
- **Title** (600, 0.875rem): nombre del pagador, nombre del teléfono.
- **Body** (400, 0.875rem, 1.5): texto corrido; medida máxima de 65-75ch mediante `max-w-prose`.
- **Label** (600, 0.75rem, `0.025em`, versalitas): rótulos de sección y botones.
- **Serie** (400, 0.625rem, `0.08em`, versalitas): serie del día, correlativo, código de
  seguridad, hora.
- **Microtexto** (5px, `0.32em`): la filigrana del borde de la cédula. Repite la serie real
  del día; es texto verdadero, legible con lupa.

### Named Rules
**La Regla de la Máquina.** Courier Prime solo viste números de serie, correlativos, códigos
y horas. Una palabra de interfaz en monoespaciada es monoespaciada como disfraz, y está
prohibida: los rótulos de sección van en Public Sans.

**La Regla del Signo Menor.** El `S/` nunca compite con la cifra: va a un tercio de su
tamaño y con opacidad reducida. La cantidad es el mensaje; la moneda es el contexto.

**La Regla de la Columna.** Toda cifra que pueda aparecer junto a otra lleva `tabular-nums`.
Sin ancho fijo, dos montos en columna se comparan mal de un vistazo.

## Layout

Contenedor de 1024px (`max-w-5xl`) para el registro de cobros y 768px (`max-w-3xl`) para
teléfonos, con márgenes de 16px que suben a 24px desde 640px. El ritmo vertical trabaja en
pasos de 4px con saltos habituales de 8, 12, 20 y 36; siempre más espacio encima de un rótulo
que debajo.

La cédula del día rompe el contenedor con márgenes negativos (`-mx-4 sm:-mx-6`) para llegar
al filo del papel: es una hoja emitida, no una tarjeta dentro de una página.

Un solo punto de quiebre real, `lg` (1024px). Por debajo, la interfaz es una columna y el
orden se invierte respecto al escritorio: emisiones y top de pagadores van **antes** de la
lista de cobros, porque con 150 filas quedarían inalcanzables en un celular. Por encima, dos
columnas de 1.6fr y 1fr con la lista a la izquierda.

Las listas largas se cortan por bloques de hora con encabezado adhesivo (`sticky top-0`), que
lleva la hora y el subtotal de ese tramo.

### Named Rules
**La Regla del Pulgar Primero.** Cuando el orden de escritorio y el de celular entren en
conflicto, manda el celular: es donde se usa el panel todo el día. El escritorio es el
momento del cierre, no el del diario.

## Elevation & Depth

**El sistema no usa sombras.** Un impreso no levita sobre su propio papel. La profundidad se
consigue por contraste de material: papel alto sobre papel, tinta sobre papel, y filetes de
1px. La única sombra viva del sistema está en el panel de confirmación desplegable, donde
hace falta separar una capa que flota de verdad sobre el contenido.

### Shadow Vocabulary
- **Relieve de capa flotante** (`box-shadow: 0 1px 1px rgb(16 36 43 / 0.08), 0 10px 24px -14px rgb(16 36 43 / 0.45)`):
  exclusivo de desplegables sobre contenido. Lleva desplazamiento y difuminado reales; un
  halo sin desplazamiento no es profundidad.

### Named Rules
**La Regla del Papel Plano.** Ninguna superficie de contenido lleva sombra. Si algo necesita
separarse, cambia de material —papel alto, tinta— o se separa con un filete.

## Shapes

Prácticamente sin radio: 0px en la cédula y las listas, 2px en campos y botones —el filo de
un impreso guillotinado, no la esquina blanda de una tarjeta—. Las separaciones son filetes
de 1px (`--linea`) y filetes dobles de 3px (`border-top: 3px double`) entre bloques de hora,
tomados de la línea de corte de un formulario impreso.

La cédula lleva doble encuadre interior (a 10px y 14px del borde) como marco impreso, y la
roseta de guilloche —epitrocoides dibujadas a 0.5px de trazo, deterministas— asomando por el
borde derecho bajo un velo de tinta que garantiza que ninguna palabra caiga sobre ella.

### Named Rules
**La Regla de la Filigrana Subordinada.** El guilloche vive solo en la cédula del día. Sobre
una lista de cobros es ruido, y ante cualquier texto cede siempre: el número manda.

## Components

### Buttons
- **Shape:** filo recto (2px de radio)
- **Primary:** tinta sobre papel alto, 10px/16px de relleno, etiqueta en 600
- **Secondary:** contorno de 1px en `--linea-fuerte`, texto en tinta media; al pasar el cursor,
  el borde y el texto se oscurecen a tinta
- **Destructive:** naranja de denominación sobre papel alto, solo dentro de un panel de
  confirmación que nombra lo que se va a perder
- **Hover / Focus:** transición de color de 150ms; foco visible con contorno de 2px en naranja
  de denominación y 2px de separación

### Chips
- **Style:** filtro de teléfono en papel alto con filete de 3px de su tinta de denominación
- **State:** seleccionado invierte a tinta con texto en papel alto; `aria-current` acompaña
  siempre al cambio de color

### Cards / Containers
No hay tarjetas. El contenido se agrupa con filetes y cambios de material. La única superficie
cerrada del sistema es la cédula: fondo de tinta, sin radio, sin sombra, doble encuadre
interior, relleno de 28px/24px que sube a 40px desde 640px.

### Inputs / Fields
- **Style:** papel alto, contorno de 1px en `--linea-fuerte`, 2px de radio
- **Focus:** el borde pasa a tinta y aparece un anillo de 3px en tinta al 12%
- **Placeholder:** tinta tenue, fijada para cumplir 4.5:1

### Navigation
Pestañas de texto con subrayado de 2px en el activo; el inactivo va en tinta tenue y se
oscurece al pasar el cursor. Sin fondo, sin caja, sin icono.

### Cédula del Día (signature)
El componente que define el sistema. Fondo de tinta a sangre, guilloche asomando por el borde
derecho bajo velo, doble encuadre, serie del día en la esquina superior derecha, valor a
escala de denominación, línea de pie con el recuento —nunca una fila de tarjetas de
estadística— y microtexto de filigrana al pie repitiendo la serie.

Cuando falta una emisión —un teléfono lleva más de 45 minutos sin señal— la cédula imprime un
sello con contorno naranja que la declara incompleta y nombra el teléfono. El total sigue
siendo cierto para lo que llegó, pero deja de presentarse como cerrado.

### Talonario
Los últimos siete días como talones: rótulo, columna de tinta apoyada sobre una línea base
visible y cifra exacta. Ordenado del más reciente al más antiguo, porque en un celular solo
caben cinco y el que siempre debe verse es hoy.

### Named Rules
**La Regla de la Base Visible.** Toda barra de medida se apoya en una línea base dibujada. Un
rectángulo suelto sobre fondo claro se lee como un cargador a medio pintar, no como una
cantidad.

## Do's and Don'ts

### Do:
- **Do** usar `tabular-nums` en toda cifra que pueda aparecer junto a otra.
- **Do** acompañar cualquier estado señalado con color de una forma o una palabra —el panel se
  lee bajo luz de calle y no todos distinguen los tonos—.
- **Do** declarar lo que falta: un teléfono sin señal, un aviso que no se pudo leer, un tope de
  200 filas. El dato ausente se nombra, no se disimula.
- **Do** dibujar los iconos en SVG con trazo de 1.5 y extremos rectos.
- **Do** mantener un único momento de movimiento: la cédula se imprime al cargar (560ms,
  `cubic-bezier(0.16, 0.84, 0.28, 1)`, con `clip-path`), y `prefers-reduced-motion` lo anula.

### Don't:
- **Don't** usar morado: es la marca de la app de terceros de la que provienen los datos y el
  producto no se presenta como suya.
- **Don't** poner sombra a una superficie de contenido.
- **Don't** vestir de monoespaciada nada que no sea una serie, un correlativo, un código o una
  hora.
- **Don't** usar el guilloche fuera de la cédula del día, ni dejar que una palabra caiga sobre
  él.
- **Don't** mostrar un subtotal con el rótulo de un total: si un filtro o una búsqueda reduce
  el conjunto, el rótulo lo dice o la cifra no cambia.
- **Don't** agrupar contenido en tarjetas cuando un filete y un cambio de material bastan.
