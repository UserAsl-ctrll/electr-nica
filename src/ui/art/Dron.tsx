import { BONE, CORAL, Chip, GOLD, Hole, INK, Lead, Print, SLATE, STEEL, Slab, Smd, TEAL, Traces } from './kit'

const MOTORS: [number, number, number][] = [[172, 150, 20], [628, 150, 70], [172, 440, 50], [628, 440, 10]]

function Motor({ x, y, a }: { x: number; y: number; a: number }) {
  return (
    <g>
      <circle cx={x} cy={y + 14} r={46} fill={INK} />
      <circle cx={x} cy={y} r={46} fill={SLATE} stroke={INK} strokeWidth={4} />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${x} ${y - 28}v-11`} stroke={GOLD} strokeWidth={11} transform={`rotate(${i * 40} ${x} ${y})`} />
      ))}
      <g transform={`rotate(${a} ${x} ${y})`}>
        {[0, 120, 240].map((r) => (
          <g key={r} transform={`rotate(${r} ${x} ${y})`}>
            <path d={`M${x - 9} ${y}C${x - 34} ${y - 50} ${x - 20} ${y - 116} ${x + 6} ${y - 124}C${x + 26} ${y - 100} ${x + 18} ${y - 50} ${x + 9} ${y}z`} fill={BONE} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
            <path d={`M${x + 3} ${y - 24}C${x + 14} ${y - 60} ${x + 16} ${y - 90} ${x + 6} ${y - 110}`} fill="none" stroke="#a79f92" strokeWidth={5} />
          </g>
        ))}
      </g>
      <circle cx={x} cy={y} r={15} fill={TEAL} stroke={INK} strokeWidth={4} />
      <circle cx={x} cy={y} r={4} fill={INK} />
    </g>
  )
}

export function Dron() {
  return (
    <g>
      <Lead d="M430 110C430 60 470 70 470 24" color={CORAL} />
      <circle cx={470} cy={22} r={13} fill={TEAL} stroke={INK} strokeWidth={4} />
      {/* Brazos */}
      {MOTORS.map(([x, y]) => (
        <g key={`${x}${y}`} strokeLinecap="round">
          <path d={`M400 306L${x} ${y + 12}`} stroke={INK} strokeWidth={56} />
          <path d={`M400 295L${x} ${y}`} stroke={INK} strokeWidth={56} />
          <path d={`M400 295L${x} ${y}`} stroke="#6a6478" strokeWidth={48} />
        </g>
      ))}
      {/* Variadores */}
      {MOTORS.map(([x, y]) => {
        const cx = 400 + (x - 400) * 0.58
        const cy = 295 + (y - 295) * 0.58
        const a = (Math.atan2(y - 295, x - 400) * 180) / Math.PI
        return (
          <g key={`${x}${y}`} transform={`translate(${cx} ${cy}) rotate(${a})`}>
            {[-10, 0, 10].map((d, i) => (
              <Lead key={d} d={`M30 ${d}H72`} color={[CORAL, GOLD, TEAL][i]} w={4} />
            ))}
            <Lead d="M-32 -7H-64" color={CORAL} w={5} /><Lead d="M-32 7H-64" color={INK} w={5} />
            <rect x={-34} y={-20} width={68} height={40} rx={4} fill="#2f8a6c" stroke={INK} strokeWidth={4} />
            <rect x={-26} y={-13} width={16} height={11} fill={INK} /><rect x={-26} y={3} width={16} height={11} fill={INK} />
            <rect x={-2} y={-12} width={25} height={24} fill={SLATE} stroke={INK} strokeWidth={2.5} />
          </g>
        )
      })}
      {MOTORS.map(([x, y, a]) => <Motor key={`${x}${y}`} x={x} y={y} a={a} />)}
      {/* Chasis */}
      <Slab x={322} y={92} w={156} h={392} fill={SLATE} depth={14} r={26}>
        <path d="M340 118v340" stroke="#fff" strokeOpacity={0.16} strokeWidth={6} />
      </Slab>
      <Slab x={352} y={106} w={96} h={52} fill="#2f8a6c" side="#17493f" depth={6} r={4}>
        <Chip x={376} y={117} w={28} h={28} pins={3} /><Smd x={428} y={120} /><Smd x={428} y={142} fill={GOLD} />
      </Slab>
      {/* Placa de potencia */}
      <Slab x={340} y={182} w={120} h={120} fill="#2f8a6c" side="#17493f" depth={8} r={6}>
        {[196, 222, 248, 274].map((y) => (
          <g key={y} fill={GOLD} stroke={INK} strokeWidth={2.5}>
            <rect x={334} y={y} width={18} height={15} /><rect x={448} y={y} width={18} height={15} />
          </g>
        ))}
        <rect x={372} y={232} width={56} height={26} fill={STEEL} stroke={INK} strokeWidth={3.5} />
        <Print x={400} y={250} fill={INK} size={13}>5 mΩ</Print>
        <circle cx={384} cy={205} r={10} fill={GOLD} stroke={INK} strokeWidth={3} /><circle cx={416} cy={205} r={10} fill={GOLD} stroke={INK} strokeWidth={3} />
        <Smd x={384} y={281} /><Smd x={416} y={281} fill={CORAL} />
      </Slab>
      {/* Controladora con conversor */}
      <Slab x={340} y={324} w={120} h={120} fill="#2f8a6c" side="#17493f" depth={8} r={6}>
        <Traces color="#24705a" d="M360 350h30M430 350v40M370 420h50" />
        <Chip x={360} y={342} w={36} h={34} pins={4} />
        <Smd x={428} y={346} /><Smd x={428} y={366} fill={TEAL} />
        <rect x={378} y={384} width={46} height={44} rx={5} fill={STEEL} stroke={INK} strokeWidth={3.5} />
        <circle cx={401} cy={406} r={15} fill={INK} /><Print x={401} y={411} size={12}>L</Print>
        <Hole x={354} y={430} /><Hole x={446} y={430} />
      </Slab>
      {/* Cámara */}
      <Slab x={358} y={462} w={84} h={74} fill={INK} depth={10} r={8}>
        <circle cx={400} cy={502} r={33} fill={SLATE} stroke={BONE} strokeWidth={4} />
        <circle cx={400} cy={502} r={20} fill={TEAL} stroke={INK} strokeWidth={4} />
        <circle cx={393} cy={494} r={6} fill="#fff" />
      </Slab>
    </g>
  )
}
