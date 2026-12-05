// Illustrative room reconstruction with genuine reproductions, not a photograph of their actual placement.
export function RoomView() {
  return <div className="bf-roomview" aria-hidden="true"><div className="bf-roomview-plane">
    <picture><source media="(min-width:1100px)" srcSet="/images/cinematic/23_salle_des_etats.webp" /><img className="bf-roomview-base" src="/images/cinematic/23_salle_des_etats-960.webp" alt="" decoding="async" loading="lazy" /></picture>
    <img className="bf-room-art bf-room-cana" src="/artwork/wedding-at-cana.jpg" alt="" loading="lazy" decoding="async" />
    <img className="bf-room-art bf-room-mona" src="/artwork/mona-lisa.jpg" alt="" loading="lazy" decoding="async" />
    <img className="bf-room-art bf-room-side1" src="/artwork/saint-john.jpg" alt="" loading="lazy" decoding="async" />
    <img className="bf-room-art bf-room-side2" src="/artwork/la-belle-ferronniere.jpg" alt="" loading="lazy" decoding="async" />
  </div></div>;
}
