import { BONE, CORAL, Can, Chip, GOLD, Hole, INK, Lead, Print, SLATE, STEEL, Slab, Smd, TEAL, Traces } from './kit'

export function Consola() {
  const pads = Array.from({ length: 15 }, (_, i) => 112 + i * 27)
  return (
    <g>
      {/* Pantalla */}
      <Lead d="M470 250C520 250 520 215 560 215V180" color={GOLD} />
      <Lead d="M470 270C540 270 540 225 585 225V180" color={TEAL} />
      <Lead d="M470 290C560 290 560 235 610 235V180" color={CORAL} />
      <Slab x={522} y={30} w={226} h={156} fill={CORAL} side="#9c3420">
        <rect x={542} y={46} width={186} height={118} rx={4} fill={BONE} stroke={INK} strokeWidth={4} />
        <rect x={552} y={56} width={150} height={98} fill={INK} />
        <path d="M562 140V118h16V98h16v24h16V84h16v30h16V96h16v44z" fill={TEAL} />
        <rect x={562} y={66} width={60} height={9} fill={GOLD} />
        <circle cx={685} cy={72} r={6} fill={CORAL} />
        <rect x={552} y={170} width={76} height={9} fill={GOLD} stroke={INK} strokeWidth={2.5} />
      </Slab>
      {/* Batería */}
      <Lead d="M562 262V232C562 215 500 330 478 330" color={CORAL} />
      <Lead d="M590 262V244C590 300 510 352 478 352" color={INK} />
      <Slab x={512} y={262} w={158} h={224} fill={STEEL} side="#74767f" depth={14} r={10}>
        <rect x={514} y={264} width={154} height={34} rx={6} fill={GOLD} stroke={INK} strokeWidth={3.5} />
        <path d="M530 316h22v146h-22z" fill="#fff" fillOpacity={0.45} />
        <Print x={604} y={392} fill={INK} size={27} turn={-90}>3,7 V</Print>
        <Print x={632} y={392} fill={INK} size={14} turn={-90}>2000 mAh</Print>
      </Slab>
      {/* Placa */}
      <Slab x={130} y={66} w={350} h={452} fill="#2b7fa3" side="#164a63" depth={14} r={16}>
        <Traces color="#1f6484" d="M210 320v80h-20M250 320v110M300 320v40M350 300h60v120M390 180h60v240M300 420v60M170 180v180l20 20v60" />
        {pads.map((y) => (
          <g key={y}>
            <rect x={138} y={y - 8} width={16} height={16} fill={GOLD} stroke={INK} strokeWidth={2.5} />
            <rect x={456} y={y - 8} width={16} height={16} fill={GOLD} stroke={INK} strokeWidth={2.5} />
          </g>
        ))}
        <Hole x={152} y={88} /><Hole x={458} y={88} /><Hole x={152} y={498} /><Hole x={458} y={498} />
        {/* Módulo ESP32 */}
        <Slab x={212} y={82} w={186} h={232} fill={SLATE} depth={8} r={4}>
          <path d="M226 122V96h26v26h26V96h26v26h26V96h26v26h26V96" fill="none" stroke={GOLD} strokeWidth={7} />
          <Slab x={226} y={138} w={158} h={160} fill={STEEL} side="#74767f" depth={6} r={4}>
            <path d="M238 150h134M238 150v60" stroke="#fff" strokeWidth={5} strokeOpacity={0.7} fill="none" />
            <Print x={305} y={212} fill={INK} size={26}>ESP32</Print>
            <path d="M285 246a28 28 0 0 1 40 0M293 256a17 17 0 0 1 24 0" fill="none" stroke={INK} strokeWidth={5} />
            <circle cx={305} cy={267} r={5} fill={INK} />
          </Slab>
        </Slab>
        {/* Regulador, LED y botones */}
        <Chip x={306} y={356} w={50} h={56} pins={3} />
        <Can x={262} y={384} r={20} fill={BONE} />
        <Smd x={390} y={352} fill={GOLD} /><Smd x={390} y={376} /><Smd x={390} y={400} fill={TEAL} />
        <Smd x={213} y={402} />
        <circle cx={213} cy={432} r={27} fill={CORAL} fillOpacity={0.35} />
        <rect x={198} y={420} width={30} height={24} rx={4} fill={CORAL} stroke={INK} strokeWidth={3.5} />
        <rect x={205} y={425} width={11} height={7} fill="#fff" />
        {[400, 184].map((x) => (
          <g key={x}>
            <Slab x={x - 16} y={462} w={46} h={36} fill={STEEL} side="#74767f" depth={5} r={3} />
            <circle cx={x + 7} cy={480} r={11} fill={INK} />
          </g>
        ))}
      </Slab>
      {/* USB-C */}
      <Slab x={262} y={478} w={86} h={62} fill={STEEL} side="#74767f" depth={8} r={8}>
        <path d="M274 490h50" stroke="#fff" strokeWidth={5} />
        <rect x={278} y={522} width={54} height={9} rx={4.5} fill={INK} />
      </Slab>
    </g>
  )
}
