// src/app/core/utils/curso.ts
// mismo nombre de curso en todo el sistema («8.° A EGB», «1.° B BGU», «Inicial A»).
// Misma regla que el backend (utils/curso.js).

export const GRADOS = ['Inicial', '1ro', '2do', '3ro', '4to', '5to', '6to', '7mo', '8vo', '9no', '10mo', '1ro BGU', '2do BGU', '3ro BGU'];
export const PARALELOS = ['A', 'B', 'C', 'D'];

const esInicial = (grado: string) => /inicial/i.test(grado);
const esBachillerato = (texto: string) => /bgu|bachillerato/i.test(texto);

export function nivelDe(grado: string = ''): string {
  if (esInicial(grado)) return 'Educación Inicial';
  if (esBachillerato(grado)) return 'Bachillerato General Unificado';
  return 'Educación General Básica';
}

export function seccionDe(grado: string = ''): string {
  if (esBachillerato(grado)) return 'Colegio · Bachillerato';
  const numero = parseInt(grado, 10);
  return [8, 9, 10].includes(numero) ? 'Colegio · Básica superior' : 'Escuela';
}

export function nombreCurso(curso: any): string {
  if (!curso) return '';
  const grado = String(curso.grado || '').trim();
  const paralelo = String(curso.paralelo || '').trim().toUpperCase();
  if (esInicial(grado)) return `${grado.replace(/inicial/i, 'Inicial')} ${paralelo}`.trim();

  const numero = grado.match(/\d+/)?.[0];
  if (!numero) return `${grado} ${paralelo}`.trim();
  const sufijo = esBachillerato(`${curso.nivel || ''} ${grado}`) ? 'BGU' : 'EGB';
  return `${numero}.° ${paralelo} ${sufijo}`.replace(/\s+/g, ' ').trim();
}

// Orden natural de los cursos: Inicial, 1.° … 10.° EGB, 1.° … 3.° BGU y luego el paralelo
export function ordenCurso(curso: any): number {
  const grado = String(curso?.grado || '');
  const base = esInicial(grado) ? 0 : (parseInt(grado, 10) || 0) + (esBachillerato(grado) ? 10 : 0);
  const paralelo = String(curso?.paralelo || 'A').toUpperCase().charCodeAt(0) - 64;
  return base * 10 + paralelo;
}