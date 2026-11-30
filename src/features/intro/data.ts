import script from "./script.json";
import own from "./voices/own.json";
import { coversTour } from "./ownVoice";
import type { IntroScript, VoiceManifest } from "./timeline";

/** The two tours: one for students, one for teachers. */
export type VideoId = "solo" | "teachers";

/** Each tour's script, typed (JSON imports type every scene's cues apart). Scene ids are unique across both, so one voice manifest holds every take. */
export const VIDEOS = script.videos as unknown as Record<VideoId, IntroScript>;

/** The tours in the order a switch shows them, with the words on the switch. */
export const VIDEO_LIST: { id: VideoId; label: string }[] = [
  { id: "solo", label: "Students" },
  { id: "teachers", label: "Teachers" },
];

/** The narration recorded by hand on /admin/content/tour-voice: some scenes, all, or none. */
export const OWN_VOICE = own as unknown as VoiceManifest;

/** No narration: every scene plays on its estimate, silent with subtitles. */
export const SILENT: VoiceManifest = { scenes: {} };

/** The voice a tour plays: the one recorded by hand once it has every scene of that tour, else none (silent, with subtitles). A tour never plays half its scenes. */
export const voiceFor = (video: VideoId, ownVoice: VoiceManifest = OWN_VOICE): VoiceManifest =>
  coversTour(VIDEOS[video], ownVoice) ? ownVoice : SILENT;
