import type { State } from './types'

// Each cue is four measures at 80 bpm. The first voice plays the bass,
// the next three make up the string section. A fourth and a falling second
// recur in the piano part, first in D minor and finally over F major.
type Chord = [number, number, number, number]
type Cue = { chords: [Chord, Chord], piano: [number, number][], pulse?: number }
const cues: Cue[] = [
  { chords: [[38, 50, 57, 65], [34, 53, 57, 62]], piano: [[1, 69], [7, 76], [10, 74], [19, 65], [25, 69]] },
  { chords: [[31, 50, 58, 65], [33, 52, 57, 62]], piano: [[2, 69], [8, 70], [11, 74], [15, 77], [22, 76], [27, 69]], pulse: 4 },
  { chords: [[29, 48, 57, 64], [36, 55, 60, 64]], piano: [[0, 72], [3, 69], [8, 76], [11, 74], [18, 67], [24, 72], [29, 76]], pulse: 2 },
  { chords: [[38, 50, 57, 65], [36, 55, 60, 64]], piano: [[5, 69], [9, 74], [18, 76], [24, 67], [27, 72]] },
  { chords: [[38, 50, 57, 64], [34, 53, 57, 62]], piano: [[10, 57], [15, 64], [19, 62], [25, 69], [28, 74]] },
  { chords: [[31, 50, 58, 65], [36, 52, 55, 62]], piano: [[0, 70], [6, 74], [9, 69], [15, 67], [20, 72], [23, 76], [28, 79]], pulse: 4 },
  { chords: [[29, 53, 57, 60], [34, 53, 60, 62]], piano: [[0, 65], [3, 69], [6, 72], [9, 79], [12, 77], [16, 70], [19, 74], [22, 77], [25, 84], [28, 81]], pulse: 4 },
  { chords: [[31, 50, 56, 58], [33, 52, 58, 61]], piano: [[5, 70], [9, 68], [13, 62], [20, 64], [23, 61], [26, 58]], pulse: 2 },
  { chords: [[38, 53, 57, 62], [29, 53, 60, 69]], piano: [[2, 69], [6, 76], [9, 74], [13, 69], [16, 72], [19, 79], [22, 77], [26, 72]] }
]
const bear: Cue = {
  chords: [[39, 51, 58, 62], [31, 50, 58, 65]],
  piano: [[0, 70], [3, 67], [8, 75], [11, 74], [18, 65], [24, 70], [29, 67]], pulse: 2
}
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const eighth = 60 / 80 / 2

/** The audio clock, independent of rendering speed, keeps musical time.
 *  Scroll only drives the sound design and selection of the next cue. */
class Orchestra {
  private room: GainNode
  private output: GainNode
  private wind: GainNode
  private windFilter: BiquadFilterNode
  private noise: AudioBuffer
  private bow: PeriodicWave
  private felt: PeriodicWave
  private motor: PeriodicWave
  private bus!: GainNode
  private chapter = -1
  private start = 0
  private previous = 0
  private next = 0
  private lastFrame = 0
  private lastWindPosition = 0
  private lastImpact = -1
  private wasBull = true

  constructor(readonly ctx: AudioContext) {
    // A synthetic stereo impulse with a short pre-delay and darker late reflections.
    const buffer = (seconds: number, channels: number) =>
      ctx.createBuffer(channels, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate)
    const ir = buffer(3.8, 2)
    let seed = 117
    const white = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1)
    for (let c = 0; c < 2; ++c) {
      const data = ir.getChannelData(c)
      let s = 0
      for (let i = Math.round(ctx.sampleRate * 0.032); i < data.length; ++i) {
        const u = i / data.length
        s += (white() - s) * (.54 - .45 * u)
        data[i] = s * (1 - u) ** 5
      }
    }
    this.noise = buffer(3, 1)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = white()

    const wave = (...harmonics: number[]) =>
      ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), new Float32Array([0, ...harmonics]))
    this.bow = wave(1, .42, .29, .20, .12, .09, .07, .05, .043, .027, .019, .012)
    this.felt = wave(1, .52, .18, .13, .04, .06, .012, .02)
    this.motor = wave(.22, .38, .16, 1, .10, .39, .10, .51, .04, .21, .05, .20, 0, .07, .02, .10)
    const hall = ctx.createConvolver()
    hall.buffer = ir
    const wet = ctx.createGain()
    wet.gain.value = .35
    this.room = ctx.createGain()
    this.output = ctx.createGain()
    this.output.gain.value = 0
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -14
    compressor.knee.value = 9
    compressor.ratio.value = 5
    compressor.release.value = .28
    this.room.connect(hall).connect(wet).connect(compressor)
    this.room.connect(compressor).connect(this.output).connect(ctx.destination)

    const windSource = ctx.createBufferSource()
    windSource.buffer = this.noise
    windSource.loop = true
    this.windFilter = ctx.createBiquadFilter()
    this.windFilter.type = 'bandpass'
    this.windFilter.Q.value = .75
    this.wind = ctx.createGain()
    this.wind.gain.value = 0
    windSource.connect(this.windFilter).connect(this.wind).connect(this.room)
    windSource.start()
  }

  fade(on: boolean) {
    this.output.gain.setTargetAtTime(on ? .88 : 0, this.ctx.currentTime, on ? .16 : .022)
  }

  private voice(at: number, hz: number, level: number, attack: number, decay: number,
                wave?: PeriodicWave, pan = 0, endHz = hz, sustain = 0) {
    const osc = this.ctx.createOscillator()
    if (wave) osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(hz, at)
    if (hz !== endHz) osc.frequency.exponentialRampToValueAtTime(endHz, at + decay * .55)
    const envelope = this.ctx.createGain()
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(level, at + attack)
    if (sustain) envelope.gain.linearRampToValueAtTime(level * .37, at + sustain)
    envelope.gain.exponentialRampToValueAtTime(.00001, at + attack + decay)
    const stereo = this.ctx.createStereoPanner()
    stereo.pan.value = pan
    osc.connect(envelope).connect(stereo).connect(this.bus)
    osc.start(at)
    osc.stop(at + attack + decay + .01)
    return osc
  }

  private rush(at: number, hz: number, level: number, attack: number, decay: number, pan = 0) {
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    source.loop = true
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = .75
    filter.frequency.setValueAtTime(hz * .42, at)
    filter.frequency.exponentialRampToValueAtTime(hz, at + attack)
    filter.frequency.exponentialRampToValueAtTime(hz * .2, at + attack + decay)
    const envelope = this.ctx.createGain()
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(level, at + attack)
    envelope.gain.exponentialRampToValueAtTime(.0001, at + attack + decay)
    const stereo = this.ctx.createStereoPanner()
    stereo.pan.setValueAtTime(-pan, at)
    stereo.pan.linearRampToValueAtTime(pan, at + attack + decay * .5)
    source.connect(filter).connect(envelope).connect(stereo).connect(this.bus)
    source.start(at)
    source.stop(at + attack + decay + .01)
  }

  private phrase(cue: Cue, step: number, at: number, state: State) {
    const chord = cue.chords[step < 16 ? 0 : 1]
    const root = frequency(chord[0])
    const finale = this.chapter === 8
    const crash = this.chapter === 7
    if (step % 16 === 0) {
      this.voice(at, root, .113, .32, 8, this.bow, 0, root, 5.66)
      this.voice(at, root, .046, 3.8, 7)
      // A slightly detuned pair of sustained bows per note, spread in stereo.
      for (let i = 1; i < chord.length; i++) {
        const hz = frequency(chord[i])
        const gain = (finale ? (step === 16 ? .071 : .055) : .038) / Math.sqrt(i)
        this.voice(at, hz * .9981, gain, .75 + .25 * i, 8, this.bow, -.62, hz * .9981, 5.82)
        this.voice(at, hz * 1.0019, gain, 2.4 + .35 * i, 6, this.bow, .62, hz * 1.0019, 6.02)
      }
      this.rush(at, 540, .046, 2.9, 5, .48)
    }
    const piano = cue.piano.find(([position]) => position === step)
    if (piano) {
      const hz = frequency(piano[1])
      const side = Math.sin(step * 5) * .3
      this.voice(at, hz, .064, .019, 3.9, this.felt, side)
      this.voice(at + .006, hz * 1.0009, .033, .08, 5.2, undefined, -side)
      this.voice(at, hz * 2.006, .016, .009, .8, this.felt, side)
    }
    if (cue.pulse && step % cue.pulse === 0) {
      const stress = crash ? state.volatility / 100 : 0
      const emphasis = step % 8 === 0 ? 1 : .58
      this.voice(at, root * 1.27, emphasis * (.07 + .09 * stress), .024, 1.1, this.bow, 0, root)
      if (crash) this.rush(at, 380, .3 * stress, .018, .7)
    }
  }

  private ignite(at: number) {
    // Starter, ignition, throttle blip and a gently uneven return to idle.
    this.rush(at, 640, .24, .09, .8)
    this.voice(at, 78, .12, .03, .52, this.motor, 0, 32)
    const v = this.voice(at + .18, 13, .20, .55, 9, this.motor, -.05)
    const pitch = v.frequency
    for (const [dt, hz] of [[.38, 21], [.87, 41], [1.48, 27], [2.12, 17], [2.40, 19], [3.2, 16], [5, 15.6]]) {
      pitch.exponentialRampToValueAtTime(hz, at + dt)
    }
    this.rush(at + .25, 290, .35, .58, 3.2)
  }

  private lock(at: number, final: boolean) {
    this.rush(at, 800, final ? .32 : .19, .018, .37)
    this.voice(at, 147, final ? .16 : .071, .009, .66, this.bow, 0, 63)
    this.voice(at + .044, 372, .025, .006, .55, undefined, -.3)
    this.voice(at + .046, 810, .011, .006, .46, undefined, .28)
    if (final) {
      this.voice(at, 63, .18, .12, 3.6, this.bow, 0, 32)
      this.rush(at, 170, .51, .51, 3.2)
    }
  }

  reset() { this.chapter=-1 }

  update(index: number, p: number, state: State) {
    const now = this.ctx.currentTime
    const changed = index !== this.chapter
    const restart = changed || (index === 2 && this.wasBull !== state.bull)
    if (restart) {
      // Keep the hall ringing while the previous arrangement falls away.
      if (this.bus) {
        const old = this.bus
        old.gain.setTargetAtTime(0, now, .17)
        window.setTimeout(() => old.disconnect(), 1700)
      }
      this.bus = this.ctx.createGain()
      this.bus.connect(this.room)
      this.chapter = index
      this.wasBull = state.bull
      this.start = now + .015
      this.next = 0
      this.previous = changed ? -1 : p
      if (index === 7) {
        this.rush(now, 330, .49, .1, 2.7)
        this.voice(now, 110, .23, .063, 3.4, this.bow, 0, 27)
      } else {
        this.rush(now, index === 1 ? 790 : 360, .19, .34, 2.1, .4)
      }
    }
    const cue = index === 2 && !state.bull ? bear : cues[index]
    // Never play a burst of missed notes after a stalled frame.
    this.next = Math.max(this.next, Math.floor((now - this.start) / eighth))
    while (this.start + this.next * eighth < now + .15) {
      this.phrase(cue, this.next % 32, Math.max(now, this.start + this.next * eighth), state)
      this.next++
    }

    const air = [.017, .101, .023, .009, .033, .049, .018, .034 + .001 * state.volatility, .056][index]
    if (now - this.lastFrame >= .024 || changed) {
      const speed = changed ? 0 : Math.min(1, Math.abs(p - this.lastWindPosition) / (now - this.lastFrame))
      this.wind.gain.setTargetAtTime(air * (1 + .3 * Math.sin(now * 1.8)) + .14 * speed, now, .12)
      this.windFilter.frequency.setTargetAtTime(172 + 168 * p + speed * 270, now, .19)
      this.lastWindPosition = p
      this.lastFrame = now
    }
    const crossed = (cue: number) => this.previous < cue && p >= cue
    if (changed || now - this.lastImpact > (index === 4 ? .14 : 1.2)) {
      if (index === 0 && crossed(.73)) {
        this.rush(now, 820, .29, .48, 1.71, .78)
        this.lastImpact = now
      } else if (index === 3 && crossed(.105)) {
        this.ignite(now)
        this.lastImpact = now
      } else if (index === 4 && p < .6 && [.05, .12, .19, .26, .32].some(crossed)) {
        this.lock(now, crossed(.32))
        this.lastImpact = now
      } else if (index === 5 && crossed(.78)) {
        this.rush(now, 490, .43, .74, 2.7, .97)
        this.voice(now, 119, .069, .69, 2.73, this.motor, .1, 72)
        this.lastImpact = now
      } else if (index === 8 && crossed(.56)) {
        this.rush(now, 610, .167, 1.32, 3.4, .59)
        this.lastImpact = now
      }
    }
    this.previous = p
  }
}

/** Audio resources are only created after a user gesture. */
export class Score {
  private orchestra?: Orchestra
  private enabled = false
  private timer = 0

  enable(on: boolean) {
    if (on && !this.orchestra) {
      if (typeof AudioContext === 'undefined') return
      this.orchestra = new Orchestra(new AudioContext())
      document.addEventListener('visibilitychange', () => this.sync())
    }
    this.enabled = on
    this.sync()
  }

  reset() { this.orchestra?.reset() }

  private sync() {
    const audio = this.orchestra
    if (!audio) return
    clearTimeout(this.timer)
    if (this.enabled && !document.hidden) {
      void audio.ctx.resume().catch(() => {})
      audio.fade(true)
    } else {
      audio.fade(false)
      this.timer = window.setTimeout(() => void audio.ctx.suspend().catch(() => {}), 165)
    }
  }

  update(index: number, p: number, state: State) {
    if (this.enabled && !document.hidden && cues[index]) this.orchestra?.update(index, p, state)
  }
}
