/**
 * Encodage « polyline » (algorithme de Google, précision 5 ≈ 1 m) : environ
 * 6 octets par point au lieu d'une soixantaine en JSON. Format lisible par les
 * bibliothèques de cartes, et suffisant pour recalculer les cellules traversées.
 */
export function encodePolyline(points: readonly { lat: number; lon: number }[]): string {
  let output = '';
  let prevLat = 0;
  let prevLon = 0;
  for (const point of points) {
    const lat = Math.round(point.lat * 1e5);
    const lon = Math.round(point.lon * 1e5);
    output += encodeSigned(lat - prevLat) + encodeSigned(lon - prevLon);
    prevLat = lat;
    prevLon = lon;
  }
  return output;
}

export function decodePolyline(encoded: string): { lat: number; lon: number }[] {
  const points: { lat: number; lon: number }[] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  const readValue = (): number => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index) - 63;
      index += 1;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += readValue();
    lon += readValue();
    points.push({ lat: lat / 1e5, lon: lon / 1e5 });
  }
  return points;
}

function encodeSigned(value: number): string {
  let v = value < 0 ? ~(value << 1) : value << 1;
  let output = '';
  while (v >= 0x20) {
    output += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
    v >>= 5;
  }
  return output + String.fromCharCode(v + 63);
}
