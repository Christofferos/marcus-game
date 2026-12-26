# Generates the background music for "En dag i Marcus liv": an original, seamlessly looping late-night synth track.
#   python3 src/scripts/make-music.py
# Writes src/audio/music.m4a (AAC, via macOS afconvert).
import os
import subprocess
import tempfile
import wave

import numpy as np

RATE = 32000
BPM = 96
BEAT = 60 / BPM
BARS = 16
LOOP_SECONDS = BARS * 4 * BEAT
OUT = os.path.join(os.path.dirname(__file__), "..", "audio", "music.m4a")

# One chord per bar (MIDI notes), A minor: Am F C G | Am F Dm E, twice; the lead only plays the second time round.
CHORDS = [
	[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
	[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59],
] * 2
# Lead melody for bars 9-16: (bar, beat, length in beats, MIDI note).
LEAD = [
	(8, 0, 1.5, 76), (8, 1.5, 0.5, 74), (8, 2, 2, 72),
	(9, 0, 1, 72), (9, 1, 1, 74), (9, 2, 2, 76),
	(10, 0, 1.5, 79), (10, 1.5, 0.5, 76), (10, 2, 2, 74),
	(11, 0, 3, 74), (11, 3, 1, 71),
	(12, 0, 1.5, 72), (12, 1.5, 0.5, 74), (12, 2, 2, 76),
	(13, 0, 1, 77), (13, 1, 1, 76), (13, 2, 2, 72),
	(14, 0, 1, 74), (14, 1, 1, 72), (14, 2, 2, 69),
	(15, 0, 2, 68), (15, 2, 2, 71),
]

rng = np.random.default_rng(7)
total = int(LOOP_SECONDS * RATE)
mix = np.zeros(total + RATE * 2)  # room for tails, folded back onto the start for a seamless loop


def freq(note):
	return 440.0 * 2 ** ((note - 69) / 12)


def envelope(n, attack, release):
	env = np.ones(n)
	a = min(n, int(attack * RATE))
	r = min(n - a, int(release * RATE))
	if a:
		env[:a] = np.linspace(0, 1, a)
	if r:
		env[n - r :] = np.linspace(1, 0, r)
	return env


def lowpass(signal, cutoff):
	alpha = 1 - np.exp(-2 * np.pi * cutoff / RATE)
	out = np.empty_like(signal)
	acc = 0.0
	for i, x in enumerate(signal):
		acc += alpha * (x - acc)
		out[i] = acc
	return out


def add(start_seconds, signal):
	start = int(start_seconds * RATE)
	mix[start : start + len(signal)] += signal


def tone(note, seconds, shape, attack=0.01, release=0.08, detune=0.0):
	n = int(seconds * RATE)
	t = np.arange(n) / RATE
	phase = (freq(note) * (1 + detune) * t) % 1
	if shape == "saw":
		wave_ = 2 * phase - 1
	elif shape == "square":
		wave_ = np.where(phase < 0.5, 1.0, -1.0)
	elif shape == "triangle":
		wave_ = 4 * np.abs(phase - 0.5) - 1
	else:
		wave_ = np.sin(2 * np.pi * phase)
	return wave_ * envelope(n, attack, release)


for bar, chord in enumerate(CHORDS):
	bar_start = bar * 4 * BEAT
	# Pad: two detuned saws per chord note, filtered soft.
	pad = sum(tone(n, 4 * BEAT + 0.3, "saw", 0.25, 0.4, d) for n in chord for d in (-0.004, 0.004))
	add(bar_start, lowpass(pad, 900) * 0.035)
	# Bass: root on eighths, octave jump on the off-beats.
	root = chord[0] - 24
	for eighth in range(8):
		note = root + (12 if eighth % 2 else 0)
		add(bar_start + eighth * BEAT / 2, lowpass(tone(note, BEAT / 2 * 0.9, "square", 0.005, 0.05), 600) * 0.16)
	# Arpeggio: sixteenths up and down the chord an octave up.
	pattern = [0, 1, 2, 1] * 4
	for step, index in enumerate(pattern):
		note = chord[index] + 12
		add(bar_start + step * BEAT / 4, lowpass(tone(note, BEAT / 4 * 0.8, "square", 0.003, 0.06), 2200) * 0.045)
	# Drums: kick on 1 and 3, snare on 2 and 4, hats on every eighth.
	for beat in range(4):
		at = bar_start + beat * BEAT
		if beat % 2 == 0:
			n = int(0.28 * RATE)
			t = np.arange(n) / RATE
			sweep = 50 + 90 * np.exp(-t * 30)
			kick = np.sin(2 * np.pi * np.cumsum(sweep) / RATE) * np.exp(-t * 11)
			add(at, kick * 0.5)
		else:
			n = int(0.18 * RATE)
			t = np.arange(n) / RATE
			snare = (lowpass(rng.uniform(-1, 1, n), 3500) * 0.8 + np.sin(2 * np.pi * 190 * t) * 0.3) * np.exp(-t * 22)
			add(at, snare * 0.26)
	for eighth in range(8):
		n = int(0.04 * RATE)
		noise = rng.uniform(-1, 1, n)
		hat = (noise - lowpass(noise, 6000)) * np.exp(-np.arange(n) / RATE * 90)
		add(bar_start + eighth * BEAT / 2, hat * (0.12 if eighth % 2 else 0.07))

for bar, beat, length, note in LEAD:
	at = (bar * 4 + beat) * BEAT
	seconds = length * BEAT
	n = int(seconds * RATE)
	vibrato = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * np.arange(n) / RATE)
	t = np.arange(n) / RATE
	phase = np.cumsum(freq(note) * vibrato) / RATE % 1
	lead = (4 * np.abs(phase - 0.5) - 1) * 0.7 + (2 * phase - 1) * 0.3
	add(at, lowpass(lead * envelope(n, 0.02, 0.12), 2600) * 0.09)
	# A quiet echo a dotted eighth later.
	add(at + BEAT * 0.75, lowpass(lead * envelope(n, 0.02, 0.12), 1500) * 0.03)

loop = mix[:total].copy()
loop[: len(mix) - total] += mix[total:]
loop /= np.max(np.abs(loop)) / 0.85
pcm = (loop * 32767).astype("<i2")

with tempfile.TemporaryDirectory() as tmp:
	wav_path = os.path.join(tmp, "music.wav")
	with wave.open(wav_path, "wb") as out:
		out.setnchannels(1)
		out.setsampwidth(2)
		out.setframerate(RATE)
		out.writeframes(pcm.tobytes())
	subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", wav_path, os.path.abspath(OUT)], check=True)
print(f"Wrote {os.path.abspath(OUT)} ({LOOP_SECONDS:.1f} s loop)")
