/**
 * The sound module: one engine for every sound in the app (the keyboards, the chord, scale and arpeggio pages,
 * the improvisation games and the looper's instruments).
 *
 *   engine/    AudioContext and output, sample loading, instruments, players (a voice with an instrument)
 *   playback/  timed notes: sequences, melodies, strums
 *   keyboard/  the two keyboards that play it: Piano (chromatic, MIDI input, scale highlighting) and ScalePiano
 *              (the computer keys locked to a key and scale). Both play the sampled instruments by default.
 *
 * Samples are played by a backend (`engine/backend.ts`), so what plays them can be swapped: Tone.js (`backends/tone.ts`) for
 * the built-in instruments, our buffer player (`backends/buffer.ts`) for runtime instruments, strict pads and offline
 * renders; `backends/choose.ts` decides. Every built-in sample is played shifted back by the cents it measures off its note
 * (`tuning.generated.json`), so the app's notes are at A440 equal temperament, the pitch the singing tools judge against.
 *
 *   npm run samples:fetch     the samples into public/instruments (sources and licences: scripts/fetch-samples.mts)
 *   npm run samples:measure   their tuning; files it cannot trust play as recorded, values set by ear go in engine/tuningPins.ts
 */
export { audioStartTime, getAudioContext, getOutputBus, wakeAudio } from "./engine/context";
export { canChooseOutput, cleanDeviceName, findDevice, listAudioDevices, openInputStream, readDeviceChoice, revealDevices, serverDeviceChoice, setDeviceChoice, subscribeDeviceChoice, INPUT_CHANNELS, type AudioDevice, type DeviceChoice, type InputChannel } from "./engine/devices";
export { partGain, tapChannels, tapSource, type ChannelTap } from "./engine/channelTap";
export { judgePair, looksOneInput, UNSURE as UNSURE_PAIR, type PairState, type PairVerdict } from "./engine/inputKind";
export { openRecordInput, type RecordInput } from "./engine/recordInput";
export { meterLevel, openLiveInput, readLiveInput, serverLiveInput, subscribeLiveInput, type LiveInput, type LiveInputHandle } from "./engine/liveInput";
export { INSTRUMENTS, INSTRUMENT_OPTIONS, OSCILLATOR_ID } from "./engine/instruments";
export { allInstrumentOptions } from "./engine/instruments";
export { useInstrumentOptions } from "./engine/useInstrumentOptions";
export { registerRuntimeInstrument, replaceRuntimeInstruments, unregisterRuntimeInstrument, type RuntimeInstrument } from "./engine/runtime";
export { createPlayer, type Player, type PlayerOptions, type Voice } from "./engine/player";
export { midiToHz, midiToName, noteToMidi, type NoteLike } from "./engine/notes";
export { preloadInstrument } from "./engine/backends/choose";
export { scheduleNote, type ScheduledNote } from "./engine/scheduled";
export { takeAudioFocus } from "./engine/focus";
export { useAudioFocus } from "./engine/useAudioFocus";
export { getSharedPiano, onSilence, playMelody, playSequence, silence, strum, type Step } from "./playback/sequence";
export { renderOffline, type OfflineClick } from "./playback/offline";
export { default as Piano, type PianoKeyInfo, type PianoProps } from "./keyboard/Piano";
export { default as ScalePiano, type ScalePianoProps, type ScalePianoSettings, type ScaleVoice } from "./keyboard/ScalePiano";
export { SCALES, NOTE_NAMES, KEY_ROWS, MIN_OCTAVE, MAX_OCTAVE, buildKeyMap, clampState as clampScalePiano, scalePitchClasses, type ScalePianoState, type KeyNote } from "./keyboard/scaleKeys";
export { DEFAULT_VOLUME, getVolume, setVolume } from "./engine/volume";
export { useVolume } from "./engine/useVolume";
export { useLateOutput } from "./engine/useLateOutput";
export { lateOutput, looksWireless, outputInUse, playAheadFor, type LateOutput } from "./engine/wireless";
