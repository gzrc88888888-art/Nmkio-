// v7 镜头：机位不动（缓推在粒子变换里做，绕眼睛放大，标题的 HTML 层不受影响）；只调辉光。
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { LENS, PIC, useUpdater } from "../../engine/updaters";
import { CAM_D, LOOK, lerp, smoother } from "../../params";
import { T7 } from "./v7params";

export const CameraV7: React.FC = () => {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  useUpdater((t) => {
    camera.position.set(0, 0, CAM_D);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.fov = 30;
    camera.near = 0.5;
    camera.far = 200;
    camera.updateProjectionMatrix();
    LENS.focus = CAM_D;
    LENS.aperture = 0;
    LENS.shutter = LOOK.shutter;
    LENS.samples = LOOK.samples;
    // 头像阶段：阈值 0.95，只留粒子自身的细光晕；高潮段（定型 → 缓推）略多一点辉光
    PIC.threshold = 0.95;
    const climax = smoother(T7.body[0] + 2.0, T7.breathStart + 1.5, t) * (1 - smoother(T7.move[0], T7.move[1], t));
    PIC.bloom = LOOK.bloom * lerp(0.45, 0.52, climax);
  }, -10);
  return null;
};
