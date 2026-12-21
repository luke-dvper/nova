// Cosmo, l'astronauta di NOVA: fluttua senza gravità e parla con il corpo (il visore è scuro).
export type Mood = 'idle' | 'wave' | 'happy' | 'think' | 'sad'

/** Braccio sinistro (per chi guarda); il destro è lo stesso, specchiato. */
function Arm({ patch }: { patch?: boolean }) {
  return (
    <>
      <path className="shade" d="M82 98Q62 96 53 115L38 150l23 10 16-30q9-15 5-32Z" />
      <path className="suit" d="M38 149q-9 19-8 39l23 5q3-18 9-33Z" />
      <path className="band" d="m46 133 24 9-5 12-24-9Z" />
      <path className="crease" d="M39 163q9 1 14 8M36 174q7 1 11 5" />
      <path className="gear-dark" d="m28 185 27 6-3 13-27-6Z" />
      <path className="stripe" d="m30 192 20 4.500" />
      <path className="gear" d="M26 198l25 6q2 11-4 17l-2 11q-3 4-6 0l1-9-4 11q-4 3-6-1l3-11-6 9q-4 1-4-3l4-11-6 5q-4-1-2-5 4-11 7-19Z" />
      <path className="crease" d="m28 211 18 5M31 219l12 3" />
      {patch && (
        <g>
          <rect className="patch" x="55" y="110" width="19" height="15" rx="3" transform="rotate(24 64 117)" />
          <path className="patch-star" d="m64.500 111 1.700 4.800 4.800 1.700-4.800 1.700-1.700 4.800-1.700-4.800-4.800-1.700 4.800-1.700Z" />
        </g>
      )}
    </>
  )
}

/** Gamba sinistra; la destra è specchiata. */
function Leg() {
  return (
    <>
      <path className="suit" d="M80 180q-6 16-3 40l-5 44q-2 14 3 24h26q4-16 4-34l6-44 1-24Z" />
      <path className="shade flat" d="M111 210l-6 44q0 18-4 34h-9q7-20 6-40l5-36Z" />
      <path className="band" d="M77.500 214q15 9 32 0l-2 14q-15 9-31 0Z" />
      <path className="crease" d="M76 250q9 6 18 2M75 262q10 4 16 0M82 198q8 6 18 4" />
      <path className="gear-dark" d="m73 284 30 1-1 9-30-1Z" />
      <path className="gear" d="M73 293h29l2 16q2 13-13 14H74q-12-2-8-15Z" />
      <path className="crease" d="M70 308q17 7 32 0M73 299q14 5 27 0" />
    </>
  )
}

const MIRROR = 'matrix(-1 0 0 1 220 0)'

export function Cosmo({ mood = 'idle', size = 150 }: { mood?: Mood; size?: number }) {
  return (
    <svg className={`cosmo ${mood}`} width={size} height={(size * 360) / 280} viewBox="-30 -15 280 360" aria-hidden="true">
      <g className="float">
        {/* zaino di sostentamento */}
        <path className="pack" d="M76 6h68l28 34v140l-20 20H68l-20-20V40Z" />
        <path className="pack-inner" d="M82 18h56l22 28v128l-14 14H74l-14-14V46Z" />
        <path className="crease" d="m82 18 16 36M138 18l-16 36" />
        <path className="band" d="M45 72h9v34h-9ZM166 72h9v34h-9ZM146 14l16 19-6 5-16-19Z" />
        <circle className="bolt" cx="91" cy="12" r="3" />
        <circle className="bolt" cx="129" cy="12" r="3" />

        <g className="leg left">
          <Leg />
        </g>
        <g transform={MIRROR}>
          <g className="leg right">
            <Leg />
          </g>
        </g>

        {/* busto */}
        <path className="suit" d="M74 98q36-14 72 0l10 34-10 40q2 16-8 24H82q-10-8-8-24l-10-40Z" />
        <path className="shade flat" d="m65 132 10 40q-2 16 8 23h14q-13-22-12-46l-4-49-7 0Z" />
        <path className="gear-light" d="M76 170q34 13 68 0l-1 12q-33 13-66 0Z" />

        {/* pannello di comando */}
        <rect className="console" x="82" y="107" width="56" height="54" rx="10" />
        <rect className="screen" x="88" y="113" width="19" height="25" rx="3" />
        <circle className="button-blue" cx="122" cy="121" r="6.500" />
        <path className="bar-red" d="M113 134h19" />
        <path className="slats" d="M112 144v12M118 144v12M124 144v12M130 144v12" />
        <circle className="knob" cx="97" cy="149" r="6.500" />
        <path className="crease" d="m93.500 145.500 7 7m0-7-7 7" />

        <g className="arm left">
          <Arm />
        </g>
        <g transform={MIRROR}>
          <g className="arm right">
            <Arm patch />
          </g>
        </g>

        {/* casco */}
        <g className="head">
          <ellipse className="shade" cx="110" cy="96" rx="31" ry="9" />
          <circle className="suit" cx="110" cy="62" r="42" />
          <path className="shade flat" d="M141 34q18 28 2 55-12 15-30 15 30-14 32-40 1-18-4-30Z" />
          <rect className="gear-light" x="62" y="52" width="12" height="26" rx="6" />
          <rect className="gear-light" x="146" y="52" width="12" height="26" rx="6" />
          <ellipse className="visor" cx="105" cy="64" rx="30" ry="31" />
          <path className="visor-light" d="M93 36q-19 8-18 30 1 18 15 26-9-15-7-30 2-17 10-26Z" />
          <ellipse className="glint" cx="119" cy="48" rx="5" ry="3" transform="rotate(35 119 48)" />
          <circle className="led" cx="68" cy="65" r="2.500" />
        </g>
      </g>
      {mood === 'think' && (
        <g className="orbit">
          <path className="spark" d="m110-12 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" />
        </g>
      )}
    </svg>
  )
}
