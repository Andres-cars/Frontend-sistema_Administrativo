// src/app/core/utils/identificacion.ts

// 10 dígitos → cédula ecuatoriana; otro formato → pasaporte de 5 a 20 letras o números.

export function normalizarIdentificacion(valor: string | null | undefined): string {
  return String(valor ?? '').replace(/[\s-]/g, '').toUpperCase();
}

export function esCedulaValida(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula)) return false;
  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return false;
  if (Number(cedula[2]) >= 6) return false;

  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let producto = Number(cedula[i]) * (i % 2 === 0 ? 2 : 1);
    if (producto > 9) producto -= 9;
    suma += producto;
  }
  return (10 - (suma % 10)) % 10 === Number(cedula[9]);
}

// Devuelve el mensaje de error o '' si la identificación es válida
export function errorIdentificacion(valor: string | null | undefined): string {
  const id = normalizarIdentificacion(valor);
  if (!id) return 'La identificación es obligatoria.';
  if (/^\d{10}$/.test(id)) return esCedulaValida(id) ? '' : 'La cédula no es válida: revisa sus 10 dígitos.';
  if (!/^[A-Z0-9]{5,20}$/.test(id)) {
    return 'La identificación debe ser una cédula de 10 dígitos o un pasaporte de 5 a 20 letras o números.';
  }
  return '';
}