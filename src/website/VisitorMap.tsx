import { ROOM_PLAN, ROUTE, STOP_AT, type StopId } from './room3dTypes';
import { useRoomStop, walkToStop } from './roomNav';

// The visitor map in the Chapters menu: Room 711's floor plan drawn from the same coordinates as
// the 3D room, with the gold route and a pin for each stop. Choosing a stop closes the menu and
// walks the 3D camera there along the route. On phones the plan is hidden and the same three
// buttons become a compact list. The active stop follows the room's scroll position.

const STOPS: { id: StopId; label: string; note: string }[] = [
  { id: 'entrance', label: 'Entrance', note: 'Where the visit starts' },
  { id: 'mona', label: 'Mona Lisa', note: 'Behind glass, mid-room' },
  { id: 'cana', label: 'The Wedding Feast at Cana', note: 'Opposite her; inspect it here' },
];
// Plan coordinates: the Cana's wall on the left, the entrance on the right (x along the room's depth).
const W = ROOM_PLAN.d, H = ROOM_PLAN.w;
const px = ([x, z]: [number, number]) => [z + W / 2, x + H / 2] as const;
const pct = (p: readonly [number, number]) => ({ left: `${(p[0] / W) * 100}%`, top: `${(p[1] / H) * 100}%` });

export function VisitorMap({ onPick }: { onPick: () => void }) {
  const here = useRoomStop();
  const route = ROUTE.map(px);
  const d = route.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  const upTo = here === 'cana' ? route.length : here === 'mona' ? 5 : 1;
  const walked = route.slice(0, upTo).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  const pick = (id: StopId) => { onPick(); walkToStop(id); };
  return (
    <section className="bf-map" aria-labelledby="bf-map-title">
      <h2 id="bf-map-title" className="bf-map-title">Room 711 map</h2>
      <div className="bf-map-plan">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <rect x=".3" y=".3" width={W - .6} height={H - .6} rx=".6" className="bf-map-room" />
          <rect x=".25" y={H / 2 - 5} width=".7" height="10" className="bf-map-cana" />
          <rect x={STOP_AT.mona.floor[1] + W / 2 + 3.4} y={H / 2 - 3.75} width=".5" height="7.5" className="bf-map-wall" />
          <rect x={STOP_AT.mona.floor[1] + W / 2 + 3.15} y={H / 2 - .3} width=".25" height=".6" className="bf-map-mona" />
          <path d={d} className="bf-map-route" />
          {upTo > 1 && <path d={walked} className="bf-map-walked" />}
        </svg>
        <ol className="bf-map-stops">
          {STOPS.map(st => (
            <li key={st.id} data-stop={st.id} style={pct(px(STOP_AT[st.id].floor))}>
              <button type="button" aria-current={here === st.id ? 'location' : undefined} onClick={() => pick(st.id)}>
                <i aria-hidden="true" />
                <span><b>{st.label}</b><small>{here === st.id ? 'You are here' : st.note}</small></span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="bf-map-note">A simplified plan of the 3D model. Choose a stop to walk there.</p>
    </section>
  );
}
