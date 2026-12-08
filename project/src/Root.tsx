import { Composition } from "remotion";
import { Film, FilmProps } from "./Film";
import { DURATION, FPS, H, W } from "./timeline";

// Main = full film. S01–S03 = the three look-dev samples (same scenes, cut to their ranges).
export const SAMPLES = {
  S01: { from: 0, dur: 14.0 },
  S02: { from: 96.0, dur: 13.0 },
  S03: { from: 133.0, dur: 13.0 },
};

const Cut: React.FC<FilmProps & { from: number }> = ({ from, ...p }) => {
  // Sequence-free offset: the film reads absolute time, so we shift via a wrapper composition
  return <Film {...p} />;
};

export const Root = () => (
  <>
    <Composition id="Main" component={Film} durationInFrames={DURATION} fps={FPS} width={W} height={H} defaultProps={{ captions: true, samples: 0, audio: true }} />
    <Composition id="Clean" component={Film} durationInFrames={DURATION} fps={FPS} width={W} height={H} defaultProps={{ captions: false, samples: 0, audio: true }} />
    <Composition id="Preview" component={Cut} durationInFrames={DURATION} fps={FPS} width={W} height={H} defaultProps={{ captions: true, samples: 3, audio: false, from: 0 }} />
  </>
);
