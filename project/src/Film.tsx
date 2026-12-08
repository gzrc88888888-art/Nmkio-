import { ThreeCanvas } from "@remotion/three";
import { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, getStaticFiles, staticFile, useVideoConfig } from "remotion";
import { Post } from "./engine/Post";
import { Overlay } from "./type/Overlay";
import { Dream } from "./scenes/Dream";
import { Question } from "./scenes/Question";
import { Winter } from "./scenes/Winter";
import { Awakening } from "./scenes/Awakening";
import { Transformation } from "./scenes/Transformation";
import { Frontier } from "./scenes/Frontier";
import { Archive } from "./scenes/Archive";

const FACES = `
@font-face { font-family: 'Archivo'; src: url('${staticFile("fonts/Archivo-VF.ttf")}') format('truetype'); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: 'Noto Sans SC'; src: url('${staticFile("fonts/NotoSansSC-VF.ttf")}') format('truetype'); font-weight: 100 900; }
@font-face { font-family: 'Noto Serif SC'; src: url('${staticFile("fonts/NotoSerifSC-VF.ttf")}') format('truetype'); font-weight: 200 900; }
@font-face { font-family: 'Courier Prime'; src: url('${staticFile("fonts/CourierPrime-Regular.ttf")}') format('truetype'); font-weight: 400; }
@font-face { font-family: 'JetBrains Mono'; src: url('${staticFile("fonts/JetBrainsMono.ttf")}') format('truetype'); font-weight: 100 800; }
`;

const FONT_SPECS = ["800 40px 'Archivo'", "300 40px 'Archivo'", "400 40px 'Noto Sans SC'", "300 40px 'Noto Sans SC'", "500 40px 'JetBrains Mono'", "400 40px 'Noto Serif SC'", "italic 400 40px 'Noto Serif SC'", "400 40px 'Courier Prime'"];

const Scene = ({ samples }: { samples: number }) => (
  <>
    <Dream />
    <Question />
    <Winter />
    <Awakening />
    <Transformation />
    <Frontier />
    <Archive />
    <Post samples={samples} />
  </>
);

export type FilmProps = { captions?: boolean; samples?: number; audio?: boolean };

export const Film: React.FC<FilmProps> = ({ captions = true, samples = 0, audio = true }) => {
  const { width, height } = useVideoConfig();
  const [handle] = useState(() => delayRender("fonts"));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all(FONT_SPECS.map((s) => document.fonts.load(s, "ABCDEFG 0123 人工智能的历史 ∧∨¬→∑Δ⊢∀²ₙ⁷·−")))
      .then(() => document.fonts.ready)
      .then(() => {
        setReady(true);
        continueRender(handle);
      });
  }, [handle]);
  const hasAudio = audio && getStaticFiles().some((f) => f.name === "audio/mix.wav");
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <style>{FACES}</style>
      {ready ? (
        <ThreeCanvas
          width={width}
          height={height}
          gl={{ antialias: false, alpha: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
          camera={{ fov: 30, near: 0.05, far: 200, position: [0, 0, 30] }}
          shadows
        >
          <Scene samples={samples} />
        </ThreeCanvas>
      ) : null}
      {ready ? <Overlay captions={captions} /> : null}
      {hasAudio ? <Audio src={staticFile("audio/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
