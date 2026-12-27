// Fallback voice (speech synthesis or babble) for a speaker without a recorded take or a profile of their own
const DEFAULT_VOICE = { p: 1, r: 1.02, g: "f" };

function getLineKey(speakerName, text) {
	let hash = 5381;
	const combined = speakerName + "|" + text;
	for (let i = 0; i < combined.length; i++) {
		hash = ((hash << 5) + hash + combined.charCodeAt(i)) >>> 0;
	}
	return "l" + hash.toString(36);
}

function base64ToArrayBuffer(base64) {
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes.buffer;
}

function computeSilenceTrim(audioBuffer) {
	const samples = audioBuffer.getChannelData(0);
	const length = samples.length;
	const sampleRate = audioBuffer.sampleRate;
	let peak = 0;
	for (let i = 0; i < length; i += 4) {
		peak = Math.max(peak, Math.abs(samples[i]));
	}
	const threshold = Math.max(0.008, peak * 0.08);
	let startIdx = 0;
	let endIdx = length - 1;
	while (startIdx < length && Math.abs(samples[startIdx]) < threshold) startIdx++;
	while (endIdx > startIdx && Math.abs(samples[endIdx]) < threshold) endIdx--;

	const startSec = Math.max(0, startIdx / sampleRate - 0.08);
	const endSec = Math.min(audioBuffer.duration, endIdx / sampleRate + 0.15);
	return endSec - startSec > 0.15 ? [startSec, endSec - startSec] : [0, audioBuffer.duration];
}

// The game passes its recorded voices (the URL of a voices.json), its music and its voice profiles by speaker name.
export function createAudio({ getEl, wait, getSpeakerActors, voiceProfiles = {}, voicesUrl, musicUrl }) {
	let audioContext = null;
	let masterGain = null;
	let isMuted = false;

	let bgmSource = null;
	let bgmGain = null;
	let engineAudio = null;

	const speechSynth = window.speechSynthesis;
	let swedishVoices = [];
	let activeSpeech = null;
	let activeVoiceNodes = [];

	// Each line key holds one or more takes; with several, a random one plays each time. A part more than one
	// person has recorded has takes labelled by actor: one actor per part is picked at random for the whole visit.
	const voiceTakes = {};
	const actorsByPart = {};
	const castActor = {};
	let recordingsLoaded = false;

	let dialogueToken = 0;
	let lastSpeakerActor = null;
	let dialogueQueue = Promise.resolve();
	let dialogueGeneration = 0;
	let pendingDialogueCount = 0;

	function loadSwedishVoices() {
		try {
			swedishVoices = speechSynth.getVoices().filter((voice) => /^sv/i.test(voice.lang));
		} catch {
			swedishVoices = [];
		}
	}

	if (speechSynth) {
		loadSwedishVoices();
		try {
			speechSynth.addEventListener("voiceschanged", loadSwedishVoices);
		} catch {
			// Some browsers do not support addEventListener on speechSynthesis
		}
	}

	function pickSwedishVoice(gender) {
		const femalePattern = /alva|klara|sofie|hedvig|astrid|female|elin|hilda|maja|ingrid/i;
		const malePattern = /oskar|male|bengt|mattias|erik|sven|gustav/i;
		const matches = swedishVoices.filter((voice) => (gender === "f" ? femalePattern : malePattern).test(voice.name));
		return matches[0] || swedishVoices[0];
	}

	function updateMusicVolume() {
		if (!bgmGain) return;
		const target = isMuted ? 0 : activeSpeech ? 0.04 : 0.1;
		const now = audioContext.currentTime;
		bgmGain.gain.cancelScheduledValues(now);
		bgmGain.gain.setValueAtTime(bgmGain.gain.value, now);
		bgmGain.gain.setTargetAtTime(target, now, 0.3);
	}

	function startMusic() {
		if (!audioContext || bgmSource) return;
		bgmSource = "loading";
		fetch(musicUrl)
			.then((res) => res.arrayBuffer())
			.then((buf) => new Promise((resolve, reject) => audioContext.decodeAudioData(buf, resolve, reject)))
			.then((audioBuffer) => {
				const source = audioContext.createBufferSource();
				source.buffer = audioBuffer;
				source.loop = true;
				bgmGain = audioContext.createGain();
				bgmGain.gain.value = 0;
				source.connect(bgmGain);
				bgmGain.connect(audioContext.destination);
				source.start();
				bgmSource = source;
				updateMusicVolume();
			})
			.catch(() => {
				bgmSource = null;
			});
	}

	function decodeVoiceTake(take) {
		if (!audioContext || !take) return Promise.resolve(null);
		if (take.buf) return Promise.resolve(take.buf);
		if (take.decoding) return take.decoding;

		take.decoding = new Promise((resolve, reject) =>
			audioContext.decodeAudioData(base64ToArrayBuffer(take.data), resolve, reject),
		)
			.then((buf) => {
				take.buf = buf;
				take.trim = computeSilenceTrim(buf);
				return buf;
			})
			.catch(() => {
				take.bad = true;
				take.decoding = null;
				return null;
			});
		return take.decoding;
	}

	function decodeAllVoiceTakes() {
		Object.values(voiceTakes).flat().forEach(decodeVoiceTake);
	}

	function loadVoiceRecordings() {
		if (recordingsLoaded) return;
		recordingsLoaded = true;
		fetch(voicesUrl)
			.then((res) => (res.ok ? res.json() : []))
			.then((entries) => {
				(Array.isArray(entries) ? entries : []).forEach((entry) => {
					if (!entry || typeof entry.data !== "string") return;
					const key = entry.who && entry.text ? getLineKey(entry.who, entry.text) : entry.id;
					if (!key) return;
					const take = {
						...{ mime: entry.mime, data: entry.data, ms: entry.ms, at: entry.at },
						...{ actor: entry.actor || "", synthetic: Boolean(entry.synthetic) },
					};
					(voiceTakes[key] ||= []).push(take);
					if (entry.who && !take.synthetic) (actorsByPart[entry.who] ||= new Set()).add(take.actor);
					decodeVoiceTake(take);
				});
			})
			.catch(() => {});
	}

	function initAudio() {
		if (!audioContext) {
			try {
				audioContext = new (window.AudioContext || window.webkitAudioContext)();
				masterGain = audioContext.createGain();
				masterGain.gain.value = 0.5;
				masterGain.connect(audioContext.destination);
			} catch {
				audioContext = null;
			}
		}
		if (audioContext) {
			if (audioContext.state === "suspended") audioContext.resume();
			startMusic();
			loadVoiceRecordings();
			decodeAllVoiceTakes();
		}
	}

	document.addEventListener("visibilitychange", () => {
		if (!audioContext) return;
		if (document.hidden) {
			audioContext.suspend();
		} else {
			audioContext.resume();
		}
	});

	function playTone(frequency, duration, waveType, volume, delaySeconds) {
		if (!audioContext || isMuted) return;
		try {
			const osc = audioContext.createOscillator();
			const gain = audioContext.createGain();
			const startTime = audioContext.currentTime + (delaySeconds || 0);
			osc.type = waveType || "sine";
			osc.frequency.value = frequency;
			gain.gain.setValueAtTime(0.0001, startTime);
			gain.gain.linearRampToValueAtTime(volume || 0.15, startTime + 0.015);
			gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
			osc.connect(gain);
			gain.connect(masterGain);
			osc.start(startTime);
			osc.stop(startTime + duration + 0.05);
		} catch {
			// Ignore Web Audio scheduling errors when context is unavailable
		}
	}

	const playDing = () => {
		playTone(880, 0.5, "sine", 0.2);
		playTone(660, 0.7, "sine", 0.2, 0.22);
	};
	const playJingle = () =>
		[523, 659, 784, 1047].forEach((freq, index) => playTone(freq, 0.35, "triangle", 0.18, index * 0.12));
	const playThud = () => playTone(120, 0.12, "square", 0.08);

	// A short burst of filtered noise: clanks, whooshes, crowd hits.
	function playNoise(duration, volume, filterFreq, delaySeconds) {
		if (!audioContext || isMuted) return;
		try {
			const length = Math.ceil(audioContext.sampleRate * duration);
			const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
			const data = buffer.getChannelData(0);
			for (let i = 0; i < length; i++) {
				data[i] = (Math.random() * 2 - 1) * (1 - i / length);
			}
			const source = audioContext.createBufferSource();
			const filter = audioContext.createBiquadFilter();
			const gain = audioContext.createGain();
			source.buffer = buffer;
			filter.type = "bandpass";
			filter.frequency.value = filterFreq || 1200;
			gain.gain.value = volume || 0.2;
			source.connect(filter);
			filter.connect(gain);
			gain.connect(masterGain);
			source.start(audioContext.currentTime + (delaySeconds || 0));
		} catch {
			// Ignore Web Audio scheduling errors when context is unavailable
		}
	}

	function setEngineSound(enabled) {
		if (!enabled) {
			if (engineAudio) {
				try {
					engineAudio.osc.stop();
				} catch {
					// Already stopped
				}
				engineAudio = null;
			}
			return;
		}
		if (!audioContext || engineAudio) return;
		try {
			const osc = audioContext.createOscillator();
			const filter = audioContext.createBiquadFilter();
			const gain = audioContext.createGain();
			osc.type = "sawtooth";
			osc.frequency.value = 50;
			filter.type = "lowpass";
			filter.frequency.value = 380;
			gain.gain.value = 0.03;
			osc.connect(filter);
			filter.connect(gain);
			gain.connect(masterGain);
			osc.start();
			engineAudio = { osc, gain };
		} catch {
			engineAudio = null;
		}
	}

	function updateEngineSound(speed) {
		if (!engineAudio) return;
		engineAudio.osc.frequency.value = 48 + Math.abs(speed) * 9;
		engineAudio.gain.gain.value = isMuted ? 0 : 0.03;
	}

	function playBabble(text, profile) {
		const step = 0.088 / profile.r;
		const baseFreq = (profile.g === "m" ? 118 : 205) * profile.p;
		let time = audioContext.currentTime + 0.03;

		for (const word of text.split(/\s+/)) {
			const syllables = Math.max(1, Math.round(word.replace(/[^a-zåäöé]/gi, "").length / 2.6));
			for (let i = 0; i < syllables; i++) {
				try {
					const osc = audioContext.createOscillator();
					const filter = audioContext.createBiquadFilter();
					const gain = audioContext.createGain();
					const pitch = baseFreq * (1 + (Math.random() - 0.5) * 0.28);
					const dur = step * (0.75 + Math.random() * 0.5);

					osc.type = profile.robot ? "square" : "sawtooth";
					osc.frequency.setValueAtTime(pitch, time);
					osc.frequency.linearRampToValueAtTime(pitch * (0.88 + Math.random() * 0.22), time + dur);
					filter.type = "bandpass";
					filter.frequency.value = 450 + Math.random() * 1400;
					filter.Q.value = 3.5;
					gain.gain.setValueAtTime(0.0001, time);
					gain.gain.linearRampToValueAtTime(0.5, time + 0.012);
					gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

					osc.connect(filter);
					filter.connect(gain);
					gain.connect(masterGain);
					osc.start(time);
					osc.stop(time + dur + 0.03);
					activeVoiceNodes.push(osc);
				} catch {
					// Ignore individual syllable audio errors
				}
				time += step * (0.9 + Math.random() * 0.35);
			}
			time += step * (/[.,?!]$/.test(word) ? 3 : 0.7);
		}
		return time - audioContext.currentTime;
	}

	// A random decoded take of the line, other than the one played last time when there is a choice
	function actorFor(speakerName) {
		const actors = [...(actorsByPart[speakerName] || [])];
		if (!(speakerName in castActor) && actors.length)
			castActor[speakerName] = actors[Math.floor(Math.random() * actors.length)];
		return castActor[speakerName];
	}

	function pickVoiceTake(speakerName, text) {
		const all = voiceTakes[getLineKey(speakerName, text)] || [];
		const actor = actorFor(speakerName);
		// Generated speech only stands in for lines nobody has recorded
		const recorded = all.filter((take) => !take.synthetic);
		const own = recorded.filter((take) => take.actor === actor);
		const takes = own.length ? own : recorded.length ? recorded : all;
		takes.forEach((take) => take.buf || decodeVoiceTake(take));
		const ready = takes.filter((take) => take.buf);
		const fresh = ready.length > 1 ? ready.filter((take) => !take.playedLast) : ready;
		const take = fresh[Math.floor(Math.random() * fresh.length)];
		if (take) takes.forEach((other) => (other.playedLast = other === take));
		return take;
	}

	function playVoiceTake(take, onEnd) {
		if (!audioContext || isMuted || !take || !take.buf) return false;
		try {
			const source = audioContext.createBufferSource();
			const gain = audioContext.createGain();
			const [offset, duration] = take.trim;
			const startAt = audioContext.currentTime + 0.02;
			// Short fades, since the silence trim can cut where a recording still has some room noise
			gain.gain.setValueAtTime(0, startAt);
			gain.gain.linearRampToValueAtTime(1.7, startAt + 0.01);
			gain.gain.setValueAtTime(1.7, startAt + Math.max(0.01, duration - 0.04));
			gain.gain.linearRampToValueAtTime(0, startAt + duration);
			source.buffer = take.buf;
			source.connect(gain);
			gain.connect(masterGain);
			source.onended = onEnd;
			source.start(startAt, offset, duration);
			activeVoiceNodes.push(source);
			return true;
		} catch {
			return false;
		}
	}

	function stopVoice() {
		try {
			// Cancelling when nothing is spoken can make an audible click on some systems
			if (speechSynth && (speechSynth.speaking || speechSynth.pending)) speechSynth.cancel();
		} catch {
			// Ignore
		}
		activeVoiceNodes.forEach((node) => {
			try {
				node.stop();
			} catch {
				// Ignore
			}
		});
		activeVoiceNodes = [];
		if (activeSpeech) {
			activeSpeech.done = true;
			activeSpeech = null;
		}
		updateMusicVolume();
	}

	function speakLine(speakerName, text, person) {
		const speechHandle = { done: true };
		if (!audioContext || isMuted) return speechHandle;

		const profile = (person && person.voice) || voiceProfiles[speakerName] || voiceProfiles._ || DEFAULT_VOICE;
		stopVoice();
		speechHandle.done = false;
		activeSpeech = speechHandle;

		const onEnd = () => {
			speechHandle.done = true;
			if (activeSpeech === speechHandle) activeSpeech = null;
			updateMusicVolume();
		};

		if (playVoiceTake(pickVoiceTake(speakerName, text), onEnd)) {
			updateMusicVolume();
			return speechHandle;
		}

		if (speechSynth && swedishVoices.length) {
			try {
				const utterance = new SpeechSynthesisUtterance(text);
				utterance.lang = "sv-SE";
				utterance.voice = pickSwedishVoice(profile.g);
				utterance.pitch = Math.min(2, profile.p);
				utterance.rate = profile.r * (profile.robot ? 0.92 : 1);
				utterance.volume = 1;
				utterance.onend = utterance.onerror = onEnd;
				// Some browsers never fire onend, so the subtitle also asks whether the browser is still speaking
				speechHandle.browserSpeech = true;
				speechSynth.speak(utterance);
			} catch {
				onEnd();
			}
		} else {
			wait(playBabble(text, profile) + 0.05).then(onEnd);
		}

		updateMusicVolume();
		return speechHandle;
	}

	async function showDialogueNow(speakerName, text, person) {
		const subtitleEl = getEl("sub");
		const token = ++dialogueToken;

		subtitleEl.innerHTML = "";
		const whoEl = document.createElement("span");
		whoEl.className = "who";
		whoEl.textContent = speakerName;
		subtitleEl.append(whoEl, text);
		subtitleEl.hidden = false;

		const actor = person || getSpeakerActors()[speakerName];
		if (lastSpeakerActor && lastSpeakerActor !== actor) {
			lastSpeakerActor.talking = false;
		}
		lastSpeakerActor = actor;
		if (actor) actor.talking = true;

		const speechHandle = speakLine(speakerName, text, actor);
		await wait(1.25 + text.length * 0.052, true);

		// Recorded takes and babble end on time. Browser speech is let finish rather than cut off, which clicks: it is
		// over when the browser says it is no longer speaking, with a cap in case that never comes.
		const spoken = () =>
			speechHandle.done || (speechHandle.browserSpeech && !speechSynth.speaking && !speechSynth.pending);
		const maxExtraTicks = speechHandle.browserSpeech ? Math.ceil(30 + text.length * 0.6) : 80;
		for (let n = 0; n < maxExtraTicks && !spoken() && token === dialogueToken; n++) {
			await wait(0.1, true);
		}

		if (actor && (token === dialogueToken || lastSpeakerActor !== actor)) {
			actor.talking = false;
		}
		if (token === dialogueToken) {
			subtitleEl.hidden = true;
			lastSpeakerActor = null;
			if (activeSpeech === speechHandle) stopVoice();
		}
		await wait(0.12);
	}

	function queueDialogue(speakerName, text, person) {
		const gen = dialogueGeneration;
		pendingDialogueCount++;
		const promise = dialogueQueue
			.then(() => (gen === dialogueGeneration ? showDialogueNow(speakerName, text, person) : null))
			.finally(() => {
				if (gen === dialogueGeneration) {
					pendingDialogueCount = Math.max(0, pendingDialogueCount - 1);
				}
			});
		dialogueQueue = promise.catch(() => {});
		return promise;
	}

	function resetDialogue() {
		dialogueGeneration++;
		dialogueQueue = Promise.resolve();
		pendingDialogueCount = 0;
		stopVoice();
		dialogueToken++;
		if (lastSpeakerActor) lastSpeakerActor.talking = false;
		lastSpeakerActor = null;
		getEl("sub").hidden = true;
	}

	getEl("mute").onclick = () => {
		initAudio();
		isMuted = !isMuted;
		getEl("mute").style.opacity = isMuted ? 0.45 : 1;
		getEl("mute").textContent = isMuted ? "TYST" : "LJUD";
		if (isMuted) stopVoice();
		updateMusicVolume();
	};

	return {
		initAudio,
		playTone,
		playDing,
		playJingle,
		playThud,
		playNoise,
		setEngineSound,
		updateEngineSound,
		stopVoice,
		queueDialogue,
		resetDialogue,
		hasActiveSpeech: () => Boolean(activeSpeech),
		getPendingDialogueCount: () => pendingDialogueCount,
	};
}
