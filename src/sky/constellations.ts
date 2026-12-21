// Forme approssimate di costellazioni vere, coordinate 0..1 (y verso il basso).
export interface Constellation {
  name: string
  stars: [number, number][]
  lines: [number, number][]
}

const chain = (n: number): [number, number][] => Array.from({ length: n - 1 }, (_, i) => [i, i + 1])

export const CONSTELLATIONS: Constellation[] = [
  {
    name: 'Orione',
    stars: [[0.5, 0.04], [0.26, 0.2], [0.7, 0.23], [0.42, 0.54], [0.5, 0.5], [0.58, 0.46], [0.32, 0.92], [0.76, 0.86]],
    lines: [[0, 1], [0, 2], [1, 3], [2, 5], [3, 4], [4, 5], [3, 6], [5, 7]],
  },
  {
    name: 'Cassiopea',
    stars: [[0.02, 0.36], [0.27, 0.66], [0.5, 0.42], [0.73, 0.72], [0.98, 0.3]],
    lines: chain(5),
  },
  {
    name: 'Grande Carro',
    stars: [[0.02, 0.36], [0.18, 0.29], [0.32, 0.36], [0.48, 0.46], [0.53, 0.7], [0.82, 0.74], [0.9, 0.47]],
    lines: [...chain(7), [6, 3]],
  },
  {
    name: 'Cigno',
    stars: [[0.5, 0.03], [0.5, 0.38], [0.5, 0.96], [0.12, 0.24], [0.32, 0.33], [0.68, 0.49], [0.9, 0.63]],
    lines: [[0, 1], [1, 2], [3, 4], [4, 1], [1, 5], [5, 6]],
  },
  {
    name: 'Lira',
    stars: [[0.42, 0.06], [0.55, 0.3], [0.78, 0.38], [0.66, 0.86], [0.43, 0.78]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
  },
  {
    name: 'Leone',
    stars: [[0.74, 0.76], [0.73, 0.55], [0.63, 0.42], [0.67, 0.24], [0.83, 0.14], [0.93, 0.26], [0.28, 0.44], [0.04, 0.72], [0.3, 0.66]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 7], [7, 8], [8, 0], [6, 8]],
  },
]
