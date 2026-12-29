import { BONE, CORAL, Chip, GOLD, Hole, INK, Print, SLATE, STEEL, Smd, TEAL, Traces } from './kit'

export function Gafas() {
  return (
    <g strokeLinejoin="round">
      {/* Patilla abierta */}
      <path d="M96 92h510c60 0 96 30 128 92l-34 22c-26-44-52-58-96-58H96z" transform="translate(0 14)" fill={INK} stroke={INK} strokeWidth={5} />
      <path d="M96 92h510c60 0 96 30 128 92l-34 22c-26-44-52-58-96-58H96z" fill={SLATE} stroke={INK} strokeWidth={5} />
      <path d="M96 76h510c14 0 28 2 40 6v22c-12-4-26-6-40-6H96z" fill="#6a6478" stroke={INK} strokeWidth={5} />
      <rect x={112} y={100} width={250} height={42} fill="#6b4fb0" stroke={INK} strokeWidth={3.5} />
      <Traces color="#4f3890" d="M130 112h40v20h50M250 108v26M280 121h70" />
      <Chip x={148} y={104} w={52} h={33} pins={3} label="SoC" />
      <Smd x={232} y={112} fill={GOLD} /><Smd x={232} y={130} /><Smd x={270} y={112} fill={TEAL} />
      <rect x={256} y={123} width={28} height={13} fill={STEEL} stroke={INK} strokeWidth={2.5} />
      {/* Vibrador */}
      <circle cx={330} cy={121} r={23} fill={INK} transform="translate(0 5)" />
      <circle cx={330} cy={121} r={23} fill={STEEL} stroke={INK} strokeWidth={4} />
      <path d="M330 121m-15 0a15 15 0 0 1 30 0z" fill={CORAL} stroke={INK} strokeWidth={3} />
      {/* Batería */}
      <rect x={384} y={101} width={200} height={42} rx={6} fill={GOLD} stroke={INK} strokeWidth={4} />
      <path d="M396 110h176" stroke="#fff" strokeOpacity={0.6} strokeWidth={5} />
      <rect x={384} y={101} width={20} height={42} fill={CORAL} stroke={INK} strokeWidth={4} />
      <Print x={496} y={132} fill={INK} size={18}>160 mAh</Print>
      {/* Bisagra */}
      <path d="M96 150V236" stroke={INK} strokeWidth={4} strokeDasharray="3 12" strokeLinecap="round" />
      <rect x={74} y={98} width={24} height={40} fill={GOLD} stroke={INK} strokeWidth={4} />
      <Hole x={86} y={118} />
      {/* Montura */}
      <g transform="translate(0 16)" fill={INK} stroke={INK} strokeWidth={6}>
        <path d="M70 262h610l10 26-18 24c0 150-26 214-128 214s-122-66-134-150c-6-30-64-30-70 0-12 84-32 150-134 150S78 462 78 312l-18-24z" />
      </g>
      <path d="M70 262h610l10 26-18 24c0 150-26 214-128 214s-122-66-134-150c-6-30-64-30-70 0-12 84-32 150-134 150S78 462 78 312l-18-24z" fill={SLATE} stroke={INK} strokeWidth={6} />
      <path d="M84 276h582" stroke="#fff" strokeOpacity={0.22} strokeWidth={6} />
      <path d="M112 312h206c6 100-14 180-104 180s-106-76-102-180z" fill="#cfe6e6" stroke={INK} strokeWidth={5} />
      <path d="M432 312h206c4 104-12 180-102 180s-110-80-104-180z" fill="#cfe6e6" stroke={INK} strokeWidth={5} />
      <path d="M140 330h60l-72 104c-6-30-6-70 12-104zM216 330h22L142 466l-9-14z" fill="#fff" fillOpacity={0.75} />
      <path d="M460 330h60l-72 104c-6-30-6-70 12-104zM536 330h22L462 466l-9-14z" fill="#fff" fillOpacity={0.75} />
      {/* Pantalla microLED */}
      <rect x={566} y={326} width={58} height={38} rx={3} fill={TEAL} stroke={INK} strokeWidth={4} />
      <path d="M574 338h26M574 350h40" stroke={BONE} strokeWidth={5} />
      <path d="M566 345L500 392" stroke={TEAL} strokeWidth={5} strokeDasharray="8 8" />
      {/* Cámara y sensor de luz */}
      <circle cx={375} cy={352} r={0} />
      <circle cx={352} cy={300} r={16} fill={INK} stroke={BONE} strokeWidth={4} />
      <circle cx={352} cy={300} r={6} fill={TEAL} />
      <rect x={382} y={287} width={30} height={26} rx={4} fill={GOLD} stroke={INK} strokeWidth={4} />
      <rect x={390} y={294} width={14} height={12} fill={INK} />
      {/* Micrófonos */}
      {[[92, 340], [92, 366]].map(([x, y]) => (
        <g key={y}>
          <circle cx={x} cy={y} r={9} fill={CORAL} stroke={INK} strokeWidth={3.5} /><circle cx={x} cy={y} r={2.5} fill={INK} />
        </g>
      ))}
    </g>
  )
}
