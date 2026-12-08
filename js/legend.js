// Legende dei voti, prese dagli scout storici AMAS.
export const LEGEND = {
  bat: { ACE: 'Punto diretto o dopo 1°/2° tocco', '+': 'Ricezione negativa loro', '-': 'Ricezione facile', ERR: 'Errore' },
  ric: { '++': 'Perfetta', '+': 'Positiva', '-': 'Negativa', SLASH: 'Slash', ERR: 'Ace subito' },
  pal: { '++': 'Alzata → punto', '+': 'Buona, attacco difeso o sbagliato', '-': 'Alzata attaccabile', '--': 'Attaccante costretto a free ball', ERR: 'Fuori asta o slash' },
  att: { '++': 'Punto', '+': 'Difesa negativa loro o rigiocata', '-': 'Difesa facile', '--': 'Murato', ERR: 'Errore diretto' },
  muro: { '++': 'Punto', '+': 'Rigiochiamo noi', '-': 'Rigiocano loro', ERR: 'Errore, invasione o mani-out' },
  dif: { '++': 'Perfetta, anche salvataggi', '+': 'Positiva', '-': 'Negativa', ERR: 'Palla a terra', SLASH: 'Slash' },
};

export const gradeLabel = (g) => ({ '-': '–', '--': '– –', SLASH: 'Slash', ERR: 'Err' }[g] || g);
export const gradeTone = (g) => (g === 'ACE' || g === '++' ? 'top' : g === '+' ? 'good' : g === '-' ? 'mid' : 'bad');
