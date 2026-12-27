/**
 * Cabeceras para que un proxy de `app/api/**` llame al backend. Reenvía el token de quien hizo la petición: el
 * backend exige sesión en todo lo que tiene datos personales y en las escrituras, así que el proxy no agrega permisos.
 */
export function cabecerasBackend(request: Request): Record<string, string> {
  const auth = request.headers.get('Authorization');
  return { 'Content-Type': 'application/json', ...(auth && { Authorization: auth }) };
}
