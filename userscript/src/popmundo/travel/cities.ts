/**
 * As 49 cidades do Popmundo: id do jogo e nome em português, como o jogo mostra.
 * Lidas do select `ddlToCity` de `/City/BookFlight` (dez/2026). As cidades não mudam.
 */

export interface GameCity {
  id: number;
  name: string;
}

export const CITIES: readonly GameCity[] = [
  { id: 8, name: "Amsterdã" },
  { id: 35, name: "Ankara" },
  { id: 61, name: "Antália" },
  { id: 58, name: "Baku" },
  { id: 9, name: "Barcelona" },
  { id: 36, name: "Belgrado" },
  { id: 7, name: "Berlim" },
  { id: 33, name: "Bruxelas" },
  { id: 46, name: "Bucareste" },
  { id: 42, name: "Budapeste" },
  { id: 17, name: "Buenos Aires" },
  { id: 60, name: "Chicago" },
  { id: 32, name: "Cidade do México" },
  { id: 39, name: "Cingapura" },
  { id: 22, name: "Copenhague" },
  { id: 29, name: "Dubrovnik" },
  { id: 1, name: "Estocolmo" },
  { id: 27, name: "Glasgow" },
  { id: 19, name: "Helsinque" },
  { id: 30, name: "Istambul" },
  { id: 47, name: "Izmir" },
  { id: 55, name: "Jacarta" },
  { id: 51, name: "Joanesburgo" },
  { id: 56, name: "Kyiv" },
  { id: 5, name: "Londres" },
  { id: 14, name: "Los Angeles" },
  { id: 24, name: "Madri" },
  { id: 54, name: "Manila" },
  { id: 10, name: "Melbourne" },
  { id: 52, name: "Milão" },
  { id: 38, name: "Montreal" },
  { id: 18, name: "Moscou" },
  { id: 11, name: "Nashville" },
  { id: 6, name: "Nova Iorque" },
  { id: 20, name: "Paris" },
  { id: 31, name: "Porto" },
  { id: 25, name: "Rio de Janeiro" },
  { id: 23, name: "Roma" },
  { id: 21, name: "São Paulo" },
  { id: 49, name: "Sarajevo" },
  { id: 50, name: "Seattle" },
  { id: 53, name: "Sofia" },
  { id: 34, name: "Tallinn" },
  { id: 62, name: "Tóquio" },
  { id: 16, name: "Toronto" },
  { id: 26, name: "Tromsø" },
  { id: 48, name: "Varsóvia" },
  { id: 28, name: "Vilnius" },
  { id: 45, name: "Xangai" },
];

export function cityName(id: number): string {
  return CITIES.find((city) => city.id === id)?.name ?? `Cidade ${id}`;
}
