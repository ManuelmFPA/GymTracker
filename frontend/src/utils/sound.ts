// Sonido del fin de descanso, generado con Web Audio (sin archivos de audio).
//
// Los navegadores móviles (sobre todo iPhone) solo dejan sonar audio si antes
// el usuario tocó algo en la página. Por eso `unlockAudio()` se llama en el
// toque del ✓: crea/reanuda el contexto de audio en ese momento, y así el
// pitido puede sonar después, cuando el descanso termine.

type AudioCtor = typeof AudioContext;

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor: AudioCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

export function unlockAudio(): void {
  // iPhone (Safari 17+): por defecto el audio web se silencia con el interruptor
  // lateral de silencio. "playback" lo trata como una alarma/reproductor y suena
  // igual (respetando el volumen). En otros navegadores esta API no existe.
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (session && session.type !== "playback") {
    try {
      session.type = "playback";
    } catch {
      /* navegador sin soporte: se ignora */
    }
  }
  const c = getContext();
  if (c && c.state === "suspended") void c.resume();
}

// Salida común: compresor/limitador + ganancia final. Permite que el sonido
// sea fuerte sin distorsionar ("romper") en el altavoz del celular.
let output: AudioNode | null = null;
function getOutput(c: AudioContext): AudioNode {
  if (output) return output;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.001;
  comp.release.value = 0.15;
  const master = c.createGain();
  master.gain.value = 1.6; // compensa lo que baja el compresor → más volumen percibido
  comp.connect(master).connect(c.destination);
  output = comp;
  return output;
}

// Una nota de campana/carillón: varias senoidales (armónicos de campana) con
// ataque instantáneo y caída exponencial. Suena limpia y agradable, no "pitido".
// Los armónicos agudos caen más rápido, como en una campana real.
const BELL_PARTIALS: Array<[ratio: number, level: number, decay: number]> = [
  [1, 1, 1],
  [2, 0.45, 0.7],
  [3, 0.22, 0.5],
  [4.2, 0.12, 0.35],
];

function bell(c: AudioContext, start: number, freq: number, length: number, volume = 1) {
  const out = getOutput(c);
  for (const [ratio, level, decay] of BELL_PARTIALS) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * ratio;
    const peak = volume * level;
    const end = start + length * decay;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(g).connect(out);
    osc.start(start);
    osc.stop(end + 0.05);
  }
}

// Arpegio Do–Mi–Sol–Do (mayor, "alegre"), en la zona de 1–2 kHz donde el
// altavoz del celular suena más fuerte.
const CHIME = [1047, 1319, 1568, 2093];

// Alarma de fin de descanso: el arpegio dos veces (~2,5 s) + vibración
// (Android; iPhone no permite vibrar desde la web).
export function playRestDone(): void {
  const c = getContext();
  if (c) {
    if (c.state === "suspended") void c.resume();
    let t = c.currentTime + 0.05;
    for (let round = 0; round < 2; round++) {
      CHIME.forEach((f, i) => bell(c, t + i * 0.14, f, i === CHIME.length - 1 ? 1.4 : 0.9));
      t += 1.1;
    }
  }
  navigator.vibrate?.([250, 120, 250, 120, 500]);
}

// Cuenta atrás (3, 2, 1): un "tin" corto y más suave que la alarma.
export function playTick(): void {
  const c = getContext();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  bell(c, c.currentTime + 0.02, 1568, 0.35, 0.55);
}
