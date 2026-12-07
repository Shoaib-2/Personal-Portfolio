// Curated scenery for the portfolio flight. These are not project or customer locations.
export const projectDestinations = [
  { slug: 'resumerocket', place: 'London', country: 'United Kingdom', code: 'GB', lat: 51.51, lon: -.13 },
  { slug: 'curalink', place: 'New York', country: 'United States', code: 'US', lat: 40.71, lon: -74.01 },
  { slug: 'rankforge', place: 'Rio de Janeiro', country: 'Brazil', code: 'BR', lat: -22.91, lon: -43.17 },
  { slug: 'sendstream', place: 'Cape Town', country: 'South Africa', code: 'ZA', lat: -33.92, lon: 18.42 },
  { slug: 'sort-your-life-with-algo', place: 'Tokyo', country: 'Japan', code: 'JP', lat: 35.68, lon: 139.69 },
];

export function coordinates({ lat, lon }) {
  return `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? 'S' : 'N'}  /  ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? 'W' : 'E'}`;
}
