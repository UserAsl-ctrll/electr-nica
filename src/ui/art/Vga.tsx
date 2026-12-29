import { BONE, CORAL, Can, Chip, GOLD, Hole, INK, Print, SLATE, STEEL, Slab, Smd, TEAL, Traces } from './kit'

export function Vga() {
  return (
    <g>
      {/* Conector de borde */}
      <rect x={590} y={262} width={74} height={256} fill="#9c3420" stroke={INK} strokeWidth={4} />
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={598} y={270 + i * 22.6} width={64} height={15} fill={GOLD} stroke={INK} strokeWidth={2.5} />
      ))}
      <Slab x={170} y={104} w={434} h={436} fill={CORAL} side="#9c3420" depth={14} r={8}>
        <Traces color="#c8432a" d="M300 215v60l50 50M400 240v40M440 240v70l-30 30M250 300v60h60M430 370h60M430 390h60M420 410h70M330 420v30M520 480v30h70M230 180v60" />
        <Hole x={560} y={516} />
        <Hole x={196} y={516} />
        {'VGFX'.split('').map((c, i) => (
          <text key={c} x={206} y={352 + i * 40} className="print" fontSize={42} fill={BONE} textAnchor="middle">{c}</text>
        ))}
        {/* DAC */}
        <Chip x={352} y={172} w={104} h={62} pins={3} />
        <path d="M368 220l70-32v10l-62 28z" fill={CORAL} /><path d="M372 224l66-24v9l-60 18z" fill="#58b368" /><path d="M378 227l60-15v9l-54 7z" fill={TEAL} />
        <Print x={404} y={260} size={15}>PALDAC</Print>
        {/* Transistor de scanlines */}
        <path d="M286 176v36M302 176v36M294 176v-8" stroke={BONE} strokeWidth={7} />
        <rect x={276} y={182} width={38} height={25} rx={3} fill={SLATE} stroke={INK} strokeWidth={3.5} />
        <Smd x={326} y={194} v fill={GOLD} />
        {/* Condensador de reset */}
        <Can x={252} y={262} r={26} />
        {/* PPU */}
        <g transform="rotate(45 385 372)">
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i} fill={BONE} stroke={INK} strokeWidth={2.5}>
              <rect x={322 + i * 18.5} y={302} width={8} height={140} />
              <rect x={315} y={309 + i * 18.5} width={140} height={8} />
            </g>
          ))}
          <rect x={325} y={317} width={120} height={120} rx={5} fill={INK} />
          <rect x={325} y={312} width={120} height={120} rx={5} fill={SLATE} stroke={INK} strokeWidth={4} />
        </g>
        <circle cx={385} cy={360} r={25} fill={BONE} />
        <path d="M358 366c-4-40 58-40 54 0l-7-13c-12 3-26 1-34-6z" fill={INK} />
        <circle cx={377} cy={366} r={3} fill={INK} /><circle cx={394} cy={366} r={3} fill={INK} />
        <Print x={385} y={406} size={15}>PPU 64K</Print>
        {/* ROM */}
        <Chip x={282} y={474} w={66} h={46} pins={3} label="ROM" />
        <Smd x={386} y={486} /><Smd x={386} y={508} fill={GOLD} /><Smd x={430} y={486} fill={TEAL} /><Smd x={430} y={508} />
        {/* Cristal */}
        <rect x={478} y={204} width={24} height={54} rx={12} fill={STEEL} stroke={INK} strokeWidth={3.5} />
        {/* Peine */}
        <Slab x={504} y={284} w={52} h={196} fill={BONE} side="#a79f92" depth={6} r={3}>
          {Array.from({ length: 16 }, (_, i) => (
            <circle key={i} cx={519 + (i % 2) * 22} cy={299 + Math.floor(i / 2) * 23.6} r={6.5} fill={INK} />
          ))}
        </Slab>
      </Slab>
      {/* Chapa y conector VGA */}
      <Slab x={130} y={86} w={516} h={24} fill={STEEL} side="#74767f" depth={6} r={3} />
      <Hole x={616} y={98} />
      {[262, 510].map((x) => (
        <Slab key={x} x={x} y={46} w={30} h={42} fill={BONE} side="#a79f92" depth={4} r={3} />
      ))}
      <path d="M306 30h190l-14 58H320z" fill="#2f6fc0" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <path d="M318 41h152" stroke="#fff" strokeOpacity={0.5} strokeWidth={5} />
      {Array.from({ length: 15 }, (_, i) => (
        <circle key={i} cx={349 + (i % 5) * 24 + (Math.floor(i / 5) === 1 ? 8 : 0)} cy={53 + Math.floor(i / 5) * 12} r={4} fill={INK} />
      ))}
    </g>
  )
}
