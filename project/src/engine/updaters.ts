// Sub-frame engine. Every scene element registers an updater that sets its state from a
// fractional time t (seconds). The accumulation pass calls all updaters once per shutter /
// lens sample, so motion blur and depth of field come from real re-renders.
import { useLayoutEffect, useRef } from "react";

type Upd = (t: number) => void;
type Entry = { ref: { current: Upd }; order: number };
const entries: Entry[] = [];

export function useUpdater(fn: Upd, order = 0) {
  const ref = useRef(fn);
  ref.current = fn;
  useLayoutEffect(() => {
    const e: Entry = { ref, order };
    entries.push(e);
    entries.sort((a, b) => a.order - b.order);
    return () => {
      const i = entries.indexOf(e);
      if (i >= 0) entries.splice(i, 1);
    };
  }, [order]);
}

export function runUpdaters(t: number) {
  for (const e of entries) e.ref.current(t);
}

/** Lens state written by the active shot's camera updater, read by the accumulation pass. */
export const LENS = {
  focus: 10, // focus distance (world units)
  aperture: 0, // lens radius (world units); 0 = pinhole
  shutter: 0.5, // fraction of a frame the shutter is open (0.5 = 180 degrees)
  samples: 8, // renders per output frame
};

/** Global picture state written by updaters, read by the grade pass. */
export const PIC = {
  exposure: 1,
  gain: [1, 1, 1] as [number, number, number],
  lift: [0, 0, 0] as [number, number, number],
  sat: 1,
  contrast: 1,
  vignette: 0.35,
  flash: 0,
  // v10: highlight pop — brightens what is already lit towards popCol, keeps blacks black (flash lifts everything)
  pop: 0,
  popCol: [1, 1, 1] as [number, number, number],
  fade: 0,
  bloom: 1,
  threshold: 0.6,
  ca: 1,
  grain: 0.05,
};

export function resetPic() {
  PIC.exposure = 1;
  PIC.gain = [1, 1, 1];
  PIC.lift = [0, 0, 0];
  PIC.sat = 1;
  PIC.contrast = 1;
  PIC.vignette = 0.35;
  PIC.flash = 0;
  PIC.pop = 0;
  PIC.popCol = [1, 1, 1];
  PIC.fade = 0;
  PIC.bloom = 1;
  PIC.threshold = 0.6;
  PIC.ca = 1;
  PIC.grain = 0.05;
}
