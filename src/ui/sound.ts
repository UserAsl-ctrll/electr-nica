/** El zumbador de la mesa: una onda cuadrada al tono que salga del circuito. */
let ctx: AudioContext | null = null
let osc: OscillatorNode
let gain: GainNode

/** Con 0 se calla. */
export function buzz(hz: number) {
  if (!ctx) {
    if (!hz) return
    ctx = new AudioContext()
    osc = ctx.createOscillator()
    gain = ctx.createGain()
    osc.type = 'square'
    gain.gain.value = 0
    osc.connect(gain).connect(ctx.destination)
    osc.start()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  const audible = hz > 30 && hz < 14000
  if (audible) osc.frequency.setTargetAtTime(hz, ctx.currentTime, 0.002)
  gain.gain.setTargetAtTime(audible ? 0.035 : 0, ctx.currentTime, 0.004)
}
