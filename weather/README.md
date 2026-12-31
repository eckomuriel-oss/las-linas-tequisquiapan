# Pronóstico de Las Linas — integración para GitHub Pages

El sitio de origen `index.html` no cambia. Al preparar el sitio estático, el script inserta el diseño aprobado de clima después de la introducción, conserva la galería y los WhatsApp, y copia los archivos del módulo. No se incluyen llaves, configuración local ni datos simulados en el sitio publicado.

## Verificación y puesta en marcha

1. Revisar las pruebas y crear una llave exclusiva de WeatherAPI.com para Las Linas. No reutilizarla en KEOQPS.
2. Guardar la llave en Settings → Secrets and variables → Actions → New repository secret, con nombre `WEATHERAPI_LAS_LINAS_KEY`. No pegarla en código ni en comentarios.
3. Verificar configuración actual de Pages y activar Source: GitHub Actions solo cuando las pruebas pasen y la llave esté disponible. El flujo publica desde main únicamente. Si la fuente anterior era una rama, conservar el ajuste previo para revertir.
4. Incorporar el cambio a main, lanzar el workflow «Las Linas - clima y sitio web» y comprobar el estado de la ejecución, la URL pública y la vista bilingüe, incluyendo el formulario de WhatsApp. No activar otra publicación concurrente.

El flujo consulta dos variantes de idioma una vez por hora, hasta 1,488 solicitudes en un mes de 31 días, aparte de ejecuciones manuales. El archivo estático contiene solo pronóstico normalizado, ubicación aproximada de Tequisquiapan, marcas temporales y atribución. Los visitantes no hacen consultas directas a WeatherAPI. Si la consulta falla, el flujo no publica un nuevo sitio; el módulo existente deja de presentar datos cuando tienen más de tres horas desde la descarga o cuatro horas desde la observación. La reserva no depende del servicio de clima.

Para ejecutar pruebas sin llave: `node --test weather/forecast.test.mjs`. Las pruebas usan respuestas sintéticas y no activan un proveedor.

Para revertir: desactivar el flujo y restaurar el método anterior de publicación de Pages (por ejemplo, desde main / root, si esa era la configuración). La versión de origen permanece en index.html.
