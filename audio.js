// Skybreak score and sound design. All instruments are generated locally.
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const { sin, exp, min, max, pow } = Math;
  const hz = n => 440 * pow(2, (n - 69) / 12);
  const pitch = n => pow(2, n / 12);
  const BPM = { home: 84, play: 132, boss: 150, victory: 104, defeat: 80 };
  const chords = [[40, 47, 55, 62], [36, 43, 52, 59], [43, 50, 59, 66], [38, 45, 54, 64]];
  const siege = [[40, 47, 55, 66], [40, 48, 55, 64], [36, 43, 52, 59], [35, 42, 51, 59]];
  const events = {
    // Instrument, minimum spacing, gain, variation in cents, stereo spread.
    rocket: ['boom', .18, .57, 40, .09],
    blast: ['burst', .11, .55, 30, .25],
    shield: ['clack', .18, .31, 37, .2],
    shot: ['report', .053, .535, 69, .07],
    reload: ['slide', .44, .41, 28, .26],
    loaded: ['clack', .26, .44, 34, .3],
    late: ['bell', .3, .14, 25, .08],
    alert: ['alarm', .3, .22, 17, .18],
    hit: ['spark', .075, .23, 115, .22],
    kill: ['burst', .07, .48, 95, .4],
    incoming: ['alarm', .32, .27, 0, .38],
    counter: ['sling', .1, .48, 30, .22],
    perfect: ['sling', .1, .56, 0, .15],
    hurt: ['impact', .19, .62, 75, .17],
    roar: ['dragon', 1.7, .65, 0, .15],
    phase: ['sweep', .45, .35, 0, .1],
    start: ['sweep', .4, .44, 0, .08],
    win: ['boom', 1.3, .49, 0, 0],
    loss: ['impact', 1.3, .51, 0, 0],
    ui: ['spark', .06, .18, 0, 0]
  };
  const stingers = {
    start: [52, 59, 64], phase: [47, 59], win: [52, 59, 64, 67, 71, 76],
    loss: [52, 47, 43, 40], counter: [71], perfect: [76, 83, 88], kill: [64, 71], ui: [76]
  };

  // The pitch slides use integrated frequency, keeping the oscillator phase continuous.
  // Cached samples let a held trigger reuse the same transient at a small cost.
  function kit() {
    const sounds = {}, jobs = [];
    const rate = 24000;
    let seed = 0x9bc17;
    function make(name, duration, sample) {
      jobs.push(() => bake(name, duration, sample));
    }
    function bake(name, duration, sample) {
      const data = new Float32Array(Math.ceil(rate * duration));
      let low = 0, mid = 0, peak = .05;
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1;
        low += .038 * (noise - low);
        mid += .34 * (noise - mid);
        const t = i / rate;
        const out = sample(t, TAU * t, low * 4, mid - low, noise - mid);
        data[i] = out * min(1, i / 28, (data.length - i - 1) / 350);
        peak = max(peak, Math.abs(data[i]));
      }
      for (let i = 0; i < data.length; i++) data[i] /= peak;
      sounds[name] = data;
    }
    make('kick', .45, (t, p, l, m) =>
      sin(52 * p - 15 * exp(-45 * t)) * exp(-10 * t) + .6 * m * exp(-105 * t));
    make('snare', .31, (t, p, l, m, h) =>
      .48 * sin(182 * p - 4 * exp(-60 * t)) * exp(-23 * t) + (m + .4 * h) * exp(-13 * t));
    make('hat', .14, (t, p, l, m, h) => h * exp(-36 * t));
    make('boom', 1.85, (t, p, l, m) =>
      (sin(48 * p - 13 * exp(-21 * t)) + .82 * l) * exp(-3 * t) + 1.2 * m * exp(-8 * t));
    make('report', .63, (t,p,l,m,h)=>{
      const bolt = Math.max(0,t-.062);
      const front = (1.22*m+1.9*h+2.5*l)*exp(-69*t);
      const body = (sin(85*p-32*exp(-43*t))+1.1*l+.68*m)*exp(-19*t);
      const click = (m+h*.44+.22*sin(922*p))*exp(-149*bolt)*(t>.062);
      const tail = (l+.44*m)*.28*exp(-6*t);
      return Math.tanh(1.23*(front+body+click+tail));
    });
    make('slide',1.12,(t,p,l,m,h)=>{
      const a=(m+.22*h)*exp(-91*t)+.48*l*exp(-32*t);
      const q=Math.max(0,t-.238), r=Math.max(0,t-.779);
      return a+(t>.238)*(sin(240*p)*.36+.56*m+h*.21)*exp(-31*q)+
        (t>.779)*(sin(118*p)*.57+1.72*m+.62*h)*exp(-48*r)+.16*m*sin(3.14*t);
    });
    make('clack',.245,(t,p,l,m,h)=>(m*1.2+.57*h+.48*sin(p*331))*exp(-49*t)+
      (t>.06)*(m+.42*h)*exp(-45*Math.max(0,t-.06)));
    make('weather',3,(t,p,l,m,h)=>(l+.52*m+.16*h)*(.89+.11*sin(2.095*t)));
    make('coil', .215, (t, p, l, m, h) => {
      const core = sin(101 * p - 18 * exp(-43 * t));
      const snap = sin(530 * p - 62 * exp(-92 * t) + .55 * sin(213 * p));
      return core * exp(-23 * t) + snap * .47 * exp(-38 * t) + (1.65 * m + .62 * h) * exp(-48 * t);
    });
    make('spark', .105, (t, p, l, m, h) =>
      (sin(1660 * p) + .6 * sin(2289 * p) + 1.6 * h) * exp(-50 * t));
    make('burst', .72, (t, p, l, m, h) =>
      (1.25 * l + sin(68 * p - 22 * exp(-28 * t))) * exp(-8 * t)
      + (m + h * .45) * exp(-11 * t) + .3 * sin(1253 * p + sin(922 * p)) * exp(-23 * t));
    make('alarm', .6, (t, p) => {
      const beat = t % .205;
      return sin(494 * p + 79 * t * t) * min(1, beat * 90) * exp(-16 * beat - 2 * t);
    });
    make('sling', .59, (t, p, l, m) =>
      (sin(181 * p + 1250 * t * t + 1.2 * sin(92 * p)) * .65 + m) * exp(-6 * t)
      + sin(88 * p - 5 * exp(-30 * t)) * exp(-11 * t));
    make('impact', .85, (t, p, l, m) =>
      (sin(51 * p - 35 * exp(-27 * t)) + .95 * l) * exp(-6 * t)
      + (1.6 * m + .4 * sin(205 * p + 4 * sin(48 * p))) * exp(-10 * t));
    make('sweep', 1, (t, p, l, m, h) =>
      (l + m + .26 * h + .42 * sin(p * (62 + 110 * t * t))) * sin(Math.PI * pow(t, 1.6)));
    make('dragon', 2.75, (t, p, l, m) => {
      const throat = 52 * p - 68 * exp(-5 * t) + 1.25 * sin(9 * p) + .38 * sin(22 * p);
      const bass = Math.tanh(2.8 * sin(throat + .6 * sin(2.03 * throat)));
      const snarl = sin(4.94 * throat + 3.4 * sin(throat) + .3 * l) + .65 * sin(7.04 * throat);
      return (bass + .54 * snarl + .76 * l + .65 * m) * (.8 + .2 * sin(13.1 * p))
        * min(1, 7 * t) * exp(-1.23 * t) * min(1, 2.75 - t);
    });
    // Tuned to C4. Varying playback speed gives higher notes shorter tails.
    make('bell', 2.5, (t, p) =>
      (sin(p * 261.626) + .44 * sin(p * 523.8) + .19 * sin(p * 1045.7) * exp(-5 * t)) * exp(-2.53 * t));
    make('pluck', .48, (t, p) =>
      sin(261.626 * p + 2.8 * exp(-14 * t) * sin(523.25 * p)) * exp(-9.5 * t));
    make('bass', .44, (t, p) =>
      Math.tanh(1.45 * sin(82.407 * p) + .3 * sin(164.814 * p) + .16 * sin(246.7 * p))
      * min(1, 175 * t) * exp(-8 * t));
    // Build a single instrument per idle callback while the title screen is up.
    // This allocates only PCM data. Audio hardware still requires a gesture.
    if (window.requestIdleCallback) {
      const prepare = () => {
        if (!jobs.length) return;
        jobs.shift()();
        if (jobs.length) window.requestIdleCallback(prepare);
      };
      window.requestIdleCallback(prepare);
    }
    return ctx => {
      while (jobs.length) jobs.shift()();
      const buffers = {};
      for (const [name, data] of Object.entries(sounds)) {
        const b = ctx.createBuffer(1, data.length, rate);
        b.copyToChannel(data, 0);
        buffers[name] = b;
      }
      return buffers;
    };
  }

  class SkyAudio {
    constructor() {
      this.mode = 'home';
      this.muted = false;
      this.left = 60;
      this.hp = 1;
      this.last = {};
      this.bank = kit();
    }
    unlock() {
      if (this.failed || this.muted) return;
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          const c = this.ctx = new AC({ latencyHint: 'interactive' });
          this.samples = this.bank(c);
          this.master = c.createGain();
          this.master.gain.value = .72;
          const filter = c.createBiquadFilter();
          filter.type = 'highpass';
          filter.frequency.value = 32;
          const comp = c.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.knee.value = 11;
          comp.ratio.value = 5;
          comp.attack.value = .003;
          comp.release.value = .165;
          const ceiling = c.createWaveShaper();
          ceiling.curve = Float32Array.from({ length: 513 }, (_, i) => .88 * Math.tanh(i / 256 - 1));
          this.master.connect(filter).connect(comp).connect(ceiling).connect(c.destination);
          this.fx = c.createGain();
          this.fx.connect(this.master);
          const wind=c.createBufferSource();
          wind.buffer=this.samples.weather;wind.loop=true;
          this._voice(wind,this.fx,c.currentTime,.114,0);
          // Two short, damped stadium reflections. No unbounded feedback path.
          for (const side of [-1, 1]) {
            const tap = c.createDelay();
            tap.delayTime.value = side === 1 ? .231 : .156;
            const wall = c.createBiquadFilter();
            wall.frequency.value = 2600;
            const level = c.createGain();
            level.gain.value = .11;
            const pan = c.createStereoPanner();
            pan.pan.value = side * .8;
            this.fx.connect(tap).connect(wall).connect(level).connect(pan).connect(this.master);
          }
          this._resetMusic();
          this.timer = setInterval(() => this._schedule(), 55);
        }
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      } catch (_) {
        this.failed = true; // The round must still work without audio hardware.
      }
    }
    setMuted(value) {
      this.muted = Boolean(value);
      if (!this.muted) this.unlock();
      if (!this.master || this.failed) return;
      this.master.gain.setTargetAtTime(this.muted ? 0 : .72, this.ctx.currentTime, .012);
    }
    update(seconds, health) {
      this.left = Number.isFinite(seconds) ? seconds : 60;
      this.hp = Number.isFinite(health) ? health : 1;
    }
    scene(name) {
      if (!Object.hasOwn(BPM, name) || name === this.mode) return;
      this.mode = name;
      if (!this.ctx || this.failed) return;
      this._resetMusic();
      if (name === 'boss') this.sfx('roar');
      if (name === 'victory') this.sfx('win');
      if (name === 'defeat') this.sfx('loss');
    }
    _resetMusic() {
      const c = this.ctx;
      if (this.music) {
        const old = this.music;
        old.gain.setTargetAtTime(0, c.currentTime, .056);
        setTimeout(() => old.disconnect(), 400);
      }
      this.music = c.createGain();
      this.music.connect(this.master);
      this.next = c.currentTime + .045;
      this.beat = 0;
    }
    _voice(source, bus, time, gain, pan, attack = 0, duration = 0) {
      const c = this.ctx;
      const fader = c.createGain();
      fader.gain.value = gain;
      if (duration) {
        fader.gain.setValueAtTime(0, time);
        fader.gain.linearRampToValueAtTime(gain, time + attack);
        fader.gain.exponentialRampToValueAtTime(.00001, time + duration);
      }
      source.connect(fader);
      if (pan) {
        const p = c.createStereoPanner();
        p.pan.value = pan;
        fader.connect(p).connect(bus);
      } else fader.connect(bus);
      source.start(time);
      if (duration) source.stop(time + duration + .01);
    }
    _sample(name, bus, time, gain, transpose = 0, pan = 0) {
      const source = this.ctx.createBufferSource();
      source.buffer = this.samples[name];
      source.playbackRate.value = pitch(transpose);
      this._voice(source, bus, time, gain, pan);
    }
    sfx(name,stereo) {
      if (!this.ctx || this.failed || this.muted || !Object.hasOwn(events, name)) return;
      const t = this.ctx.currentTime;
      const [sample, spacing, gain, cents, width] = events[name];
      if (t - (this.last[name] ?? -10) < spacing) return;
      this.last[name] = t;
      const pan = stereo ?? (Math.random() * 2 - 1) * width;
      this._sample(sample, this.fx, t, gain, (Math.random() * 2 - 1) * cents / 100, pan);
      const motif = stingers[name];
      if (!motif) return;
      const large = name === 'win' || name === 'loss';
      const dt = large ? .132 : name === 'start' ? .095 : .053;
      motif.forEach((note, i) => {
        this._sample('bell', this.fx, t + dt * i, large ? .2 : name === 'kill' ? .048 : .115,
          note - 60, (i % 2 ? -.26 : .26));
      });
    }
    _schedule() {
      const c = this.ctx;
      if (this.failed || this.muted || c.state !== 'running' || document.hidden) return;
      const step = 15 / BPM[this.mode];
      // Skip elapsed notes after a tab stalls. Catch-up bursts would mask game cues.
      if (this.next < c.currentTime) {
        const skipped = Math.ceil((c.currentTime - this.next) / step);
        this.beat += skipped;
        this.next += skipped * step;
      }
      while (this.next < c.currentTime + .165) {
        this._step(this.beat++, this.next, step);
        this.next += step;
      }
    }
    _step(beat, t, step) {
      const play = this.mode === 'play', boss = this.mode === 'boss';
      const bar = Math.floor(beat / 16) % 4, i = beat % 16;
      const chord = (boss ? siege : chords)[this.mode === 'defeat' ? 0 : bar];
      const root = chord[0];
      const note = (key, volume, n = 0, pan = 0) => this._sample(key, this.music, t, volume, n, pan);
      if (!i) {
        chord.forEach((n, j) => {
          const drone = this.ctx.createOscillator();
          drone.type = j === 0 || j === 2 ? 'triangle' : 'sine';
          drone.frequency.value = hz(n) * (1 + (j % 2 ? .001 : -.001));
          this._voice(drone, this.music, t, j === 0 ? .11 : .062, j % 2 ? .44 : -.44, 5 * step, 34 * step);
        });
      }
      if (!play && !boss) {
        if (this.mode !== 'defeat' && [2, 7, 12].includes(i)) {
          note('bell', .073, chord[i === 7 ? 2 : i === 12 ? 1 : 3] - 48, i === 7 ? .6 : -.45);
        }
        if (!i && this.mode === 'home') note('boom', .121, -2);
        return;
      }
      const urgent = this.left <= 9 || this.hp <= .25;
      if ((boss ? [0, 3, 6, 8, 10, 14] : [0, 6, 8, 11]).includes(i)) note('kick', .24);
      if (i === 4 || i === 12) note('snare', .154, -2);
      if (i % 2 === 0 || (boss && i > 11)) note('hat', i % 4 === 0 ? .033 : .067, i % 3, i % 4 ? .4 : -.4);
      if ([0, 3, 6, 8, 11, 14].includes(i)) note('bass', .167, root - 40 + (i === 11 ? 12 : 0));
      if (i % 4 === 2 || (boss && i % 4 === 0)) {
        note('pluck', boss ? .1 : .074, chord[[0, 2, 1, 2, 3, 2, 1, 2][i / 2]] - 48, i % 4 ? .47 : -.47);
      }
      if (urgent && i % 4 === 0) note('bell', .093, i === 0 ? 16 : 4);
    }
    dispose() {
      clearInterval(this.timer);
      if (this.ctx) this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = this.music = this.samples = this.fx = null;
      this.last = {};
    }
  }
  window.SkyAudio = SkyAudio;
})();
