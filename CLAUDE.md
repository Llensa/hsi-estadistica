# Estadísticas médicas (volcado-hsi)

App de escritorio (Electron, sin backend) que lee el Detalle Nominal de Consultorios Externos de HSI
(o los reportes por profesional) y arma los reportes mensuales: Resumen estadístico mensual, Volcado de
consultas por profesional, Obras sociales, Ecografía, Radiología, Laboratorio, Recursos humanos
y el C-2 (Informe Epidemiológico Semanal).
Desde dic. 2026 ya no hay "Ver General" (planilla consolidada y formulario 2.1), ni planilla suelta por
profesional, ni Anexos II, ni Excel general, ni Carga en el sistema: repetían lo mismo que los formularios. Hay un respaldo de esa
versión en `../respaldo-antes-de-limpieza-2026-12-05`.

## Comandos

- `npm install`: instalar dependencias
- `npm start`: servidor de desarrollo en http://localhost:4200
- `npm run build`: compilación de producción (usala para verificar que no hay errores)
- `npm test`: tests de `src/app/core` (necesita Chrome, o `CHROME_BIN` apuntando a Edge)
- `npm run app`: compila y abre la app de escritorio
- `npm run dist`: genera `release/Estadisticas-medicas.exe` (portable)
- Archivos de prueba con datos inventados: `ejemplos/`

## Stack

- Angular 20: componentes standalone, signals, zoneless, control flow `@if`/`@for`
- Tailwind CSS 4 vía `postcss.config.json` y `@import "tailwindcss"` en `src/styles.css`.
  No usar `tailwind.config.js` ni directivas `@tailwind` (son de la versión 3).
- SheetJS (`xlsx`) desde cdn.sheetjs.com, cargado con `import()` dinámico
- Windows + PowerShell en la PC del usuario

## Estructura

- `src/app/core/`: lógica sin interfaz. Mantener funciones puras y testeables.
  - `columnas.ts`: nombres de columnas aceptados de HSI (normalizados con `normClave`)
  - `parse-reporte.ts`: lectura del Excel, búsqueda del encabezado, separación por profesional
  - `calculos.ts`: fechas, edad, rangos etarios, N/R, matriz de 31 días (con programas por día)
  - `periodo.ts`: filas de un mes y servicio de una planilla (compartido por todos los formularios)
  - `programas.ts`: programas reconocidos en los textos de HSI (crecimiento, desnutrición, lactancia,
    embarazo con trimestre, puérpera, anticoncepción)
  - `horario.ts`: carga horaria semanal -> horas de cada día del mes
  - `infosalud.ts`: servicios y códigos de InfoSalud -> filas del Resumen y turno
  - `imagenes.ts`: ecografías y radiografías del mes (servicios de imágenes)
  - `laboratorio.ts`: prestaciones del Resumen Mensual del Laboratorio (Dpto. de Bioquímica)
  - `obras-sociales.ts`: cobertura del mes (obra social, Programa Sumar aparte, sin cobertura)
  - `avisos.ts`: avisos de calidad de datos
  - `busqueda.ts`: filtro de profesionales de la barra lateral
  - `c2.ts`: C-2 semanal: semana epidemiológica, frente (casos con nombre), dorso (conteo por edad),
    clasificación de cada diagnóstico (contado, a revisar, sin evento) y diccionario propio
  - `c2-texto.ts`: abreviaturas de la jerga médica, códigos CIE-10 en el texto y errores de tipeo
  - `registros.ts`: lo escrito a mano en los formularios mensuales; se guarda solo (archivo en la PC
    vía `preload.cjs`, o localStorage en el navegador) y con respaldo .json
  - `formularios.ts`, `prestaciones.ts`: volcado, resumen, ecografía y radiología
  - `lector.ts`, `lector.worker.ts`: lectura de Excel en un Web Worker
  - `estado.ts`: estado global con signals
  - `confirmacion.ts` y `quitar.ts`: confirmación antes de borrar
- `src/app/components/`: un componente por archivo, plantilla inline, `OnPush`

## Reglas de negocio (no cambiar sin confirmar con el usuario)

- Encabezado: la fila que contiene "Fecha de atención" (normalmente la fila 4).
- Edad = fecha de atención - fecha de nacimiento.
- Rangos: -1, 1, 2 a 4, 5 a 9, 10 a 14, 15 a 19, 20 a 49, 50 a 64, 65 y más.
- Género: "Varón cis" = M, "Mujer cis" = F. Otro valor o vacío: se usa la columna "Sexo" si existe;
  si no, "Sin Especificar".
- Consultas nuevas de niños (formularios): las N del día por edad: menores de 1, 1 a 4, 5 a 14.
- Sexo sin especificar: columna propia "Sin especificar" en Volcado y Resumen (M + F + S/E = TOTAL).
- Programas (`programas.ts`): sugerencias editables. Crecimiento por edad (<15); desnutrición y
  embarazo 1ra vez = N, ulterior = R; embarazo solo va a un trimestre si HSI lo dice (si no, se avisa);
  anticoncepción N = ingreso, R = en programa.
- Horas asistenciales del Volcado: salen de la carga horaria semanal del profesional (se guarda sin mes)
  y se corrigen día por día.
- Lo calculado (HSI u horario) se muestra en verde; lo escrito a mano manda. Borrar lo escrito vuelve al cálculo.
- Filas del Resumen (`infosalud.ts`, criterio de Juan 11-dic-2026): una por servicio y especificación
  de InfoSalud, con el código completado solo (99-0 Clínica general, 99-3 Medicina de familia,
  199-0 Pediatría, 41-0 Tocoginecología, 42-42 Obstetricia, 57-0 Psicología...).
  - En HSI "Especialidad" es el título del profesional y "Unidad jerárquica" el servicio donde atiende.
    Manda la especialidad si es de la lista ("Medicina general y/o familia" -> 99-3 aunque atienda en
    Pediatría; "Obstetricia" -> 42 aunque esté en Tocoginecología; psicólogos -> 57 en cualquier unidad).
    Si es general (Médico, Salud pública, Emergentología, Medicina del trabajo, Cirugía general),
    manda la unidad: Servicio de Clínica Médica -> 99-0, Servicio de Medicina de Familia -> 99-3.
  - Si en un CAPS ninguna fila trae la unidad, se usa la del mismo profesional en otro archivo o CAPS.
    Si no se sabe, no entra en el Resumen y se avisa.
  - Solo consultorios externos: enfermería, odontología, laboratorio y agente sanitario no van (se avisa
    cuáles quedaron afuera; sus volcados siguen). Odontología se reconoce también como estomatología,
    bucomaxilofacial, ortodoncia, etc., para que no caiga en Clínica general por la unidad.
  - Ecografía y radiología van juntas en la fila "Diagnóstico por imagen" (Juan 18-dic-2026), sin código
    de InfoSalud confirmado: se escribe a mano en el Resumen. En la barra lateral es un solo apartado
    (`modulo-imagenes.ts`) con los dos formularios.
  - Vespertino (50, o 53 en familia) según el turno marcado en el Volcado; el turno solo se pide en
    los servicios que InfoSalud separa (clínica, familia, pediatría, tocoginecología, oftalmología,
    traumatología). Sin marcar va a la mañana, con aviso.
  - El recuadro de horas suma por profesión (`horas-profesion.ts`).
- Recursos humanos (Juan 18-dic-2026): una planilla por división del Resumen (`divisionRrhh` en
  `infosalud.ts`: misma fila, código y turno), y aparte Odontología, Enfermería, Laboratorio... Las horas
  asistenciales y otras de cada día salen del Volcado del profesional (en verde, se corrigen a mano) y
  se avisa si el total no coincide con la fila del Resumen.
- CAPS: cada archivo (o cada establecimiento dentro de un archivo) se separa. Con más de un CAPS
  cargado hay un selector en la barra lateral y todo (formularios, C-2, lista de profesionales) es del
  CAPS elegido. Lo escrito a mano se guarda por CAPS (alcance con '|caps', ver `registros.ts`).
  El mismo profesional en dos CAPS no es un duplicado.
- Laboratorio (`laboratorio.ts`, planilla del CS N° 76, mayo 2026): propios, recibidos y derivados por
  prestación, a mano (HSI no trae las prácticas: el motivo dice solo "prueba de laboratorio").
  Sugerencias en verde: Acto bioquímico propio = atenciones de laboratorio de HSI del mes;
  Descartable = Acto bioquímico; personas atendidas: cons. ext. = acto propio - urgencia (661200),
  urgencia = 661200 propios, recibidos = acto recibidos; muestras derivadas = acto derivados.
  Área, tipo de laboratorio, hospital de derivación y firma se guardan sin mes (por CAPS).
- Programa Sumar no es obra social: se cuenta aparte en Obras sociales.
- N/R: primera atención de cada DNI dentro de la planilla del profesional = N; las siguientes = R.
- TOTAL CONSULTAS = N + R. Fila T = suma vertical.
- Si un archivo trae varios profesionales, se separa en una planilla por profesional.
- Quitar planillas siempre pide confirmación.
- C-2: semana epidemiológica de domingo a sábado; la semana 1 es la que tiene el 4 de enero.
  Grupos del dorso: <1, 1, 2 a 4, 5 a 9, 10 a 14, 15 a 24, 25 a 34, 35 a 44, 45 a 64, 65 y +, s/esp.
  La patología sale de 'Problemas de salud' (reglas en `c2.ts`, abreviaturas y CIE-10 en `c2-texto.ts`).
  Nada se descarta: lo dudoso (error de tipeo, "descartado", "contacto", "control", edad fuera de rango,
  COVID-19) queda "A revisar" sin contarse. Bronquitis (aguda o con obstrucción, para Juan es lo mismo),
  broncoespasmo y asma = BOR; bronquiolitis solo en menores de 2 años. "Tos" y "control" (niño sano)
  no son eventos. Gripe/influenza = ETI. El motivo de consulta no se usa.
  El diccionario propio (texto de HSI -> evento) manda sobre las reglas. Cada paciente cuenta una vez
  por patología (dorso) o por evento (frente) en la semana. El frente incluye siempre mordeduras
  de animales e intento de suicidio / autoeliminación.

## Convenciones

- Textos de la interfaz en español rioplatense (vos), cortos y claros.
- Impresión: formularios a tamaño real (A4 sin márgenes) y C-2 en A4 horizontal.
  Lo que no se imprime lleva la clase `no-print`.
- Después de cada cambio, correr `npm run build` y revisar que no haya errores.

## Datos sensibles

Los Excel reales de HSI tienen nombres, DNI y diagnósticos de pacientes.
Nunca leer, copiar ni pedir archivos reales: usar solo `ejemplos/` o archivos
con datos inventados.

`electron/main.cjs` bloquea toda conexión externa y usa una sesión solo en memoria.
No quitar esas protecciones ni agregar persistencia de datos sin confirmar con el usuario.
Única persistencia aprobada por el usuario (dic. 2026): lo escrito a mano en los formularios mensuales
(`userData/formularios.json`, incluye carga horaria y nombres de profesionales de RRHH), más el respaldo
.json. En el mismo archivo (aprobado 10-dic-2026): el diccionario de diagnósticos del C-2 y los números
corregidos del dorso. Las correcciones del frente del C-2 tienen datos de pacientes: solo en memoria. Nunca guardar datos de pacientes de HSI (lo calculado no se guarda: se recalcula al cargar).
`electron/preload.cjs` expone solo `guardarPdf`, `leerFormularios` y `guardarFormularios`: no agregarle
más funciones sin confirmar.

## C-2

- `hoja-c2-frente.ts` y `hoja-c2-dorso.ts` copian el formulario impreso de Epidemiología de Mendoza
  (medidas en mm, 20 renglones por hoja). Los textos del dorso (ENO) están en `c2.ts`.
- En impresión no dejar márgenes en `.c2-marco` ni usar `<details>`: Chromium agrega una hoja en blanco.
