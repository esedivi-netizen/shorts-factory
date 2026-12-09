import React from "react";
import { Composition, staticFile, getInputProps } from "remotion";
import { Probe } from "./Probe";
import { CastSheet } from "./CastSheet";
import { PoseTest } from "./PoseTest";
import { Lint } from "./Lint";
import { Corridor, CORRIDOR_FRAMES } from "./Corridor";
import { FilmComp, FILM_PATH } from "./Film";
import { totalFrames, type Film } from "./engine/film";
export const Root: React.FC = () => (<>
  <Composition id="Film" component={FilmComp} durationInFrames={300} fps={30} width={1080} height={1920}
    calculateMetadata={async () => {
      const p = (getInputProps() as { film?: string }).film ?? FILM_PATH;
      const film: Film = await (await fetch(staticFile(p))).json();
      const h = (getInputProps() as { height?: number }).height; // render size override, e.g. 1280 for a 720p draft
      const k = h ? h / film.height : 1;
      return { durationInFrames: totalFrames(film), fps: film.fps, width: Math.round((film.width * k) / 2) * 2, height: Math.round((film.height * k) / 2) * 2 };
    }} />
  <Composition id="Corridor" component={Corridor} durationInFrames={CORRIDOR_FRAMES} fps={30} width={1080} height={1920}
    calculateMetadata={async () => { const h = (getInputProps() as { height?: number }).height; const k = h ? h / 1920 : 1; return { width: Math.round(1080 * k / 2) * 2, height: Math.round(1920 * k / 2) * 2 }; }} />
  <Composition id="Lint" component={Lint} durationInFrames={1} fps={30} width={1080} height={1920} />
  <Composition id="Probe" component={Probe} durationInFrames={30} fps={30} width={1080} height={1920} />
  <Composition id="PoseTest" component={PoseTest} durationInFrames={1} fps={30} width={2400} height={560} />
  <Composition id="CastSheet" component={CastSheet} durationInFrames={1} fps={30} width={1800} height={6000} />
</>);
