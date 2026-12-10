# Estadísticas médicas (HSI)

Aplicación de escritorio para armar los reportes mensuales del centro de salud (Resumen estadístico
mensual, Volcado de consultas, Carga en el sistema, Obras sociales, Ecografía, Radiología, Recursos
humanos) y el C-2 semanal, a partir de los Excel exportados de HSI. Todo se procesa en la PC: la app no se conecta a internet ni guarda los
datos de pacientes cargados. Lo único que guarda es lo que se escribe a mano en los formularios mensuales.

Hecha con Angular 20, Tailwind CSS 4, SheetJS y Electron.

## Aviso de responsabilidad

**Leé este aviso antes de usar el programa. Al usarlo, lo aceptás.**

Este programa se entrega "tal como está", sin garantías de ningún tipo, ni siquiera de que
sus cálculos sean exactos. Quien lo usa debe controlar los resultados antes de presentarlos.

Los archivos que se cargan pueden contener datos personales y de salud, que la Ley 25.326
de Protección de Datos Personales de Argentina considera sensibles. **La persona o institución
que usa el programa es la única responsable** de:

- tener autorización para acceder a esos datos y tratarlos;
- guardar, imprimir, compartir y eliminar de forma segura los archivos y las planillas;
- cualquier filtración, pérdida, acceso indebido o mal uso de los datos;
- cumplir la normativa aplicable y las reglas de su institución.

**El creador del programa no accede a los datos, no los recibe ni los administra**, y no se
hace responsable por las filtraciones, los daños o los usos indebidos que surjan del uso del
programa, en la máxima medida que permita la ley.

## Usar la app (Windows)

1. Conseguí el archivo **`Estadisticas-medicas.exe`**. No hace falta instalar nada.
2. Abrilo con doble clic. Puede tardar hasta 20 segundos en arrancar. Solo se abre una ventana
   por vez: si ya está abierta, se trae al frente. Cada vez que se abre hay que aceptar el aviso
   de responsabilidad.
3. La primera vez, Windows puede mostrar "Windows protegió su PC" porque el programa no tiene
   firma digital. Si lo recibiste de una fuente de confianza, tocá **Más información** y
   **Ejecutar de todas formas**.

Guardá los Excel de HSI en una carpeta personal protegida, nunca dentro de la carpeta del proyecto.

## Generar el .exe

Con Node.js instalado, dentro de la carpeta del proyecto:

```powershell
npm install
npm run dist
```

El archivo queda en `release\Estadisticas-medicas.exe`. Para probar la app sin generar el
archivo, usá `npm run app`.

## Desarrollo: abrir en el navegador

Este modo no tiene las protecciones del `.exe`. Usalo solo con los archivos de `ejemplos`.

1. Instalá **Node.js LTS** desde https://nodejs.org (versión 22 o 24) y reiniciá la PC.
2. Descomprimí el zip en una carpeta **nueva y vacía**, por ejemplo `C:\proyectos\volcado-hsi`.
   - No la pongas dentro de otra carpeta que tenga `package.json` o `node_modules`.
   - Evitá OneDrive y el Escritorio sincronizado.
3. Doble clic en **`iniciar.bat`**. La primera vez instala todo (unos minutos) y después abre
   `http://localhost:4200` solo.
4. Para probar, arrastrá los archivos de la carpeta `ejemplos` (son datos inventados).
5. Para cerrar la app, cerrá la ventana negra. Para volver a usarla, doble clic en `iniciar.bat`.

### Alternativa con la terminal

Abrí PowerShell **dentro** de la carpeta del proyecto (donde está `package.json`) y corré:

```powershell
npm install
npm start
```

Si PowerShell dice que "la ejecución de scripts está deshabilitada", usá `iniciar.bat`
o abrí "Símbolo del sistema" (cmd) en lugar de PowerShell.

## Cómo se usa

Se carga el **Detalle Nominal de Consultorios Externos** de HSI (o los reportes por profesional) y se
elige el mes arriba de cada reporte. Establecimiento y departamento salen de HSI y se pueden corregir.
Todo lo que sale de HSI (o del horario) se ve **en verde** y se puede corregir escribiendo encima; si se
borra lo escrito, vuelve el valor calculado.

- **Resumen estadístico mensual**: una fila por servicio con la suma de sus volcados y TOTAL GENERAL.
  Incluye la columna **Sin especificar** (sexo no informado en HSI): Masculino + Femenino + Sin
  especificar = TOTAL. Si hay más de 22 servicios sigue en otra hoja.
- **Volcado de consultas**: "Resumen/Volcado de Consultas Ambulatorias" por profesional y servicio,
  31 días. Tocar un profesional en la barra lateral abre su volcado.
  - **Carga horaria**: se marcan los días que atiende (L M X J V S D) con sus horas, o se escribe
    "Horas por día" y **Aplicar**. La columna de horas asistenciales se llena sola y muestra el total del
    mes; feriados y cambios se corrigen en la hoja. El horario queda guardado para los meses siguientes.
  - **Programas** que se reconocen en HSI: control de crecimiento (por edad), desnutrición, lactancia,
    control de embarazo (solo si HSI dice el trimestre o las semanas; si no, se avisa), puérpera ulterior
    y anticoncepción (nueva = ingreso, repetida = en programa).
  - **Quitar a este profesional** (con confirmación) y los avisos de calidad de datos de su archivo.
- **Carga en el sistema**: los 30 campos del "Resumen mensual de Consultorio Externo" por servicio,
  numerados igual que el sistema; tocar un valor lo copia.
- **Obras sociales**: atenciones y pacientes del mes con obra social o prepaga, **Programa Sumar
  (aparte, porque no es obra social)** y sin cobertura. Gráficos de cobertura, de las obras sociales con
  más atenciones y de cobertura por servicio, y la tabla completa con las atenciones sin n° de afiliado.
- **Ecografía** (Diagnóstico y Tratamiento, servicio 18) y **Radiología**: los estudios que HSI registra
  en los servicios de imágenes se ubican solos en su renglón (por ejemplo "ecografía abdominal" va a
  18.01.12); lo que no tiene renglón va a los renglones libres. Si HSI no dice qué estudio se hizo,
  se avisa cuántas atenciones hay que cargar a mano. Placas, equipos y recursos humanos son a mano.
- **Recursos humanos**: distribución horaria diaria por persona y actividad, una planilla por servicio.
  **Traer profesionales de HSI** arma una planilla por servicio con los profesionales del mes.
- **C-2 Epidemiológico (semanal)**: Informe Epidemiológico Semanal C-2 de la semana elegida (de domingo
  a sábado). El **frente** lista con nombre los eventos de notificación obligatoria y los casos
  especiales (sífilis, VIH, hepatitis, neumonía, bronquiolitis, mordeduras de animales, intento de
  suicidio / autoeliminación, botulismo, SUH, triquinosis, rubéola, sarampión, entre otros), 20 por
  hoja. El **dorso** cuenta los casos por patología y grupo de edad. Debajo hay una lista de qué
  diagnósticos de HSI se contaron en cada fila: revisala antes de presentar. **Descargar C-2 (PDF)**
  guarda el formulario de Epidemiología de Mendoza tal cual el impreso. El Excel puede llevar solo el
  dorso (conteos) o frente y dorso (con datos de pacientes, bajo tu responsabilidad).
- Lo escrito a mano **se guarda solo en esta PC** (en la carpeta de datos del programa) y aparece al
  volver a abrir la app. Nunca se guardan datos de pacientes de HSI. **Guardar** baja un respaldo
  `.json` y **Cargar** lo recupera (por ejemplo en otra PC). Conviene guardar un respaldo al terminar
  cada mes.

En el diálogo de impresión desactivá "Encabezados y pies de página".

## Reglas de cálculo

- **Encabezado**: se busca la fila que tiene "Fecha de atención" (normalmente la fila 4).
- **Día**: sale de "Fecha de atención". **Edad**: diferencia entre atención y nacimiento.
- **Rangos**: -1, 1, 2 a 4, 5 a 9, 10 a 14, 15 a 19, 20 a 49, 50 a 64, 65 y más.
- **Género**: "Varón cis" = M, "Mujer cis" = F. Si es otro valor o está vacío y HSI trae la
  columna "Sexo", se usa esa. Si tampoco hay sexo, va a "Sin Especificar" y aparece en los avisos.
- **N / R**: la primera atención de cada DNI del profesional en el mes es N; las siguientes, R.
- **TOTAL CONSULTAS** = N + R. La fila **T** suma cada columna.
- **Filas descartadas**: sin fecha válida, nacimiento posterior a la atención o edad mayor
  a 120. Se listan con número de fila en los avisos.
- **Varios profesionales en un archivo**: se separa en una planilla por profesional.
  Las filas sin profesional van a "Sin profesional informado" con un aviso.
- **Mismo profesional en dos archivos del mismo mes**: aparece un aviso, porque sus
  atenciones se sumarían dos veces en el resumen.
- **Quitar**: siempre pide confirmación. Si el archivo tenía varios profesionales, se puede
  quitar uno solo o el archivo completo.
- **C-2**: la patología se detecta por las palabras de "Problemas de Salud / Diagnóstico" (reglas en
  `src/app/core/c2.ts`). Si la celda trae varios problemas separados por coma, cada uno se clasifica
  por separado. Cada paciente cuenta una vez por patología en la semana. "Ideación suicida" no cuenta
  como intento de suicidio. "Bronquitis" sola no entra en ninguna fila del dorso. Domicilio,
  distrito y departamento salen de HSI si el Excel trae esas columnas (en el Detalle Nominal, el departamento sale
  de "Municipio").
- **Obras sociales**: "Programa Sumar" (o "Plan Nacer") se cuenta aparte. Vacíos y valores como
  "Sin obra social", "Ninguna" o "-" son sin cobertura (lista en `src/app/core/obras-sociales.ts`).

## Si algo falla

| Problema | Qué hacer |
| --- | --- |
| `npm install` falla con `xlsx` o `cdn.sheetjs.com` | La red bloquea ese sitio. Probá desde otra red. No instales `xlsx@0.18.5`: tiene fallas de seguridad conocidas. |
| `ERESOLVE` | Estás en una carpeta vieja. Usá una carpeta nueva y vacía. |
| La página se ve sin estilos | Verificá que exista `postcss.config.json` y que **no** exista `tailwind.config.js`. Cerrá y volvé a abrir `iniciar.bat`. |
| Pantalla en blanco | En `npm start`: F12 > Console, copiá el error en rojo. En el `.exe` las herramientas de desarrollo están desactivadas. |
| "No se encontró la columna 'Fecha de atención'" | El Excel usa otro nombre. Agregalo en `src/app/core/columnas.ts`. |

## Estructura

- `src/app/core/`: lógica sin interfaz
  - `columnas.ts`: nombres de columnas aceptados
  - `parse-reporte.ts`: lectura del Excel
  - `calculos.ts`: fechas, edad, rangos, N/R y matriz de 31 días
  - `periodo.ts`: filas de un mes y servicio
  - `programas.ts`: programas reconocidos en los textos de HSI
  - `horario.ts`: carga horaria semanal
  - `imagenes.ts`: ecografías y radiografías
  - `obras-sociales.ts`: cobertura (obra social, Programa Sumar, sin cobertura)
  - `avisos.ts`: avisos de calidad de datos
  - `busqueda.ts`: filtro de profesionales
  - `c2.ts`: C-2 semanal (frente y dorso)
  - `lector.ts`, `lector.worker.ts`: lectura de Excel en segundo plano
  - `estado.ts`: estado global (signals)
  - `confirmacion.ts`, `quitar.ts`: confirmación antes de quitar
- `src/app/components/`: barra lateral, carga de archivos, un `modulo-*` por reporte y las hojas a
  tamaño real (`hoja-*`)
- `electron/main.cjs`: app de escritorio, bloqueo de internet y sesión solo en memoria
- `electron/preload.cjs`: único puente con la página: guardar el C-2 en PDF y leer/guardar los
  formularios mensuales
- `src/app/core/registros.ts`, `formularios.ts`, `prestaciones.ts`: formularios mensuales
- `src/styles.css`: Tailwind (`@import "tailwindcss"`) y estilos de impresión
- `postcss.config.json`: conecta Tailwind 4 con Angular
- `ejemplos/`: archivos de prueba con datos inventados
- `CLAUDE.md`: contexto del proyecto para Claude Code
