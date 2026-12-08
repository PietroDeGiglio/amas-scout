// Rosa di default AMAS Volley Bari. Ruoli: P palleggiatore, O opposto, C centrale, L laterale, LIB libero.
const p = (id, first, last, number, role, teams, alias) =>
  ({ id, first, last, number, role, teams, photo: `assets/players/${id}.jpg`, ...(alias ? { alias } : {}) });

export const DEFAULT_ROSTER = [
  // Prima Divisione
  p('nicolo-spizzico', 'Nicolò', 'Spizzico', 22, 'P', ['1D']),
  p('davide-de-palma', 'Davide', 'De Palma', 27, 'O', ['1D']),
  p('donato-del-basso', 'Donato', 'Del Basso', 24, 'O', ['1D', 'U19']),
  p('davide-portino', 'Davide', 'Portino', 7, 'C', ['1D']),
  p('federico-vasco', 'Federico', 'Vasco', 17, 'C', ['1D']),
  p('pietro-de-giglio', 'Pietro', 'De Giglio', 12, 'C', ['1D']),
  p('domenico-saracino', 'Domenico', 'Saracino', 5, 'L', ['1D']),
  p('matteo-serviddio', 'Matteo', 'Serviddio', 4, 'L', ['1D']),
  p('francesco-le-grazie', 'Francesco', 'Le Grazie', 8, 'L', ['1D']),
  p('daniele-telegrafo', 'Daniele', 'Telegrafo', 16, 'L', ['1D', 'U19'], 'Jhonny'),
  p('luca-tambone', 'Luca', 'Tambone', 6, 'LIB', ['1D']),
  p('marco-leonardo-marino', 'Marco', 'Marino', 1, 'LIB', ['1D']),
  // Under 19
  p('vincenzo-ancona', 'Vincenzo', 'Ancona', 13, 'P', ['U19']),
  p('nicolo-costante', 'Nicolò', 'Costante', 19, 'P', ['U19']),
  p('andrea-de-martino', 'Andrea', 'De Martino', 44, 'O', ['U19']),
  p('vito-girone', 'Vito', 'Girone', 10, 'O', ['U19']),
  p('claudio-sette', 'Claudio', 'Sette', 3, 'C', ['U19']),
  p('galileo-ceglie', 'Galileo', 'Ceglie', 2, 'C', ['U19']),
  p('luigi-bardi', 'Luigi', 'Bardi', 11, 'C', ['U19']),
  p('matteo-bellomo', 'Matteo', 'Bellomo', 21, 'C', ['U19']),
  p('andrea-sette', 'Andrea', 'Sette', 7, 'L', ['U19']),
  p('federico-piccinno', 'Federico', 'Piccinno', 37, 'L', ['U19']),
  p('paolo-fiore', 'Paolo', 'Fiore', 33, 'L', ['U19']),
  p('lorenzo-erbi', 'Lorenzo', 'Erbi', 14, 'LIB', ['U19']),
  p('mattia-sblendorio', 'Mattia', 'Sblendorio', 38, 'LIB', ['U19']),
];

export const ROLE_NAMES = { P: 'Palleggiatore', O: 'Opposto', C: 'Centrale', L: 'Laterale', LIB: 'Libero' };
export const ROLE_SHORT = { P: 'P', O: 'O', C: 'C', L: 'L', LIB: 'Lib' };

// Ruoli "affini" per ordinare le sostituzioni: stesso ruolo, poi affini, poi il resto.
const AFFINE = { P: ['O'], O: ['L', 'P'], C: ['O'], L: ['O', 'LIB'], LIB: ['L'] };
export function subOrder(outRole, candidates) {
  const rank = (r) => (r === outRole ? 0 : (AFFINE[outRole] || []).includes(r) ? 1 + AFFINE[outRole].indexOf(r) : 9);
  return [...candidates].sort((a, b) => rank(a.role) - rank(b.role) || a.number - b.number);
}

export const displayName = (pl) => `${pl.first} ${pl.last}`;
