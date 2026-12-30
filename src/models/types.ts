/** Un aparato que se gira, se desmonta y se vuelve a montar en 3D. */

export interface Piece {
  /** El mismo nombre que lleva en `render/<aparato>.py`. */
  id: string
  name: string
  /** Qué hace, como se lo dirías a quien empieza. */
  what: string
  /** Pista para encontrarla sin decir su nombre. Sin ella no entra en el juego. */
  clue?: string
  /** Piezas que tienen que estar puestas para poner esta. Al revés: mientras esta siga puesta, no salen. */
  needs?: string[]
  /** Pieza sobre la que va: si se quita aquella, esta se va con ella. */
  on?: string
  /** Las piezas con el mismo valor son intercambiables. */
  same?: string
  practice?: string
  lesson?: string
}

export interface Model {
  /** El de su archivo en `assets/modelos`. */
  id: string
  name: string
  /** Página de la que cuelga. */
  back: string
  /** La que nunca se quita: todo lo demás se monta en ella. */
  base: string
  /** En orden de montaje. */
  pieces: Piece[]
}
