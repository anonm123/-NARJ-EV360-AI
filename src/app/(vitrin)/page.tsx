import { CinemaHome } from '@/components/cinema/cinema-home';
import { CITIES } from '@/lib/data/cities';
import { projector, turkeyPath, viewSize } from '@/lib/geo';

export default function HomePage() {
  const W = 1000;
  const p = projector(W);
  const cities = CITIES.map((c) => {
    const [x, y] = p(c.lat, c.lng);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, name: c.name };
  });
  return <CinemaHome turkey={turkeyPath(W)} size={viewSize(W)} cities={cities} />;
}
