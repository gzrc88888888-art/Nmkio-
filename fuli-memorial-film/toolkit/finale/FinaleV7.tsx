// 《复利》终章 v7 · 34 秒：接点帧（城市光点）→ 一生一张纸 → 问句 → 巴菲特一人的粒子人像（全片视觉高潮）→ 标题 → 金尘飘散 → 黑。
// 没有芒格，没有星。
import { ThreeCanvas } from "@remotion/three";
import { useEffect, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useVideoConfig } from "remotion";
import { Post } from "../../engine/Post";
import { CAM_D, COLORS, FOV } from "../../params";
import { FONT_FACES, FONT_SAMPLE, FONT_SPECS } from "../Layers";
import { CameraV7 } from "./CameraV7";
import { ContactSheetV7, FadeToBlackV7, QuestionV7, TitleCardV7 } from "./LayersV7";
import { PortraitV7 } from "./PortraitV7";

export const FinaleV7: React.FC<{ samples?: number }> = ({ samples = 0 }) => {
  const { width, height } = useVideoConfig();
  const [handle] = useState(() => delayRender("finale v7 assets"));
  const [data, setData] = useState<Float32Array | null>(null);
  useEffect(() => {
    Promise.all([
      fetch(staticFile("portrait.bin")).then((r) => r.arrayBuffer()),
      Promise.all(FONT_SPECS.map((s) => document.fonts.load(s, FONT_SAMPLE))).then(() => document.fonts.ready),
    ])
      .then(([b]) => {
        setData(new Float32Array(b as ArrayBuffer));
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return (
    <AbsoluteFill style={{ background: COLORS.bg }}>
      <style>{FONT_FACES}</style>
      {data ? (
        <ThreeCanvas
          width={width}
          height={height}
          gl={{ antialias: false, alpha: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
          camera={{ fov: FOV, near: 0.5, far: 200, position: [0, 0, CAM_D] }}
        >
          <CameraV7 />
          <PortraitV7 data={data} />
          <Post samples={samples} />
        </ThreeCanvas>
      ) : null}
      {data ? (
        <>
          <QuestionV7 />
          <TitleCardV7 />
          <ContactSheetV7 />
          <FadeToBlackV7 />
        </>
      ) : null}
    </AbsoluteFill>
  );
};
