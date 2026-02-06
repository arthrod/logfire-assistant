import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { wipe } from "@remotion/transitions/wipe";
import { fade } from "@remotion/transitions/fade";
import { HookScene } from "./scenes/HookScene";
import { ScreenshotShowcase } from "./scenes/ScreenshotShowcase";
import { SolutionReveal } from "./scenes/SolutionReveal";
import { LiveDemo } from "./scenes/LiveDemo";
import { PowerStats } from "./scenes/PowerStats";
import { CallToAction } from "./scenes/CallToAction";

/*
 * Video timeline (40s @ 30fps = 1200 frames):
 *
 * Scene 1: Hook             150 frames (5s)    Kinetic typography pain point
 *    ~~ fade (12 frames) ~~
 * Scene 2: Screenshots      150 frames (5s)    Rapid-fire product hero shots
 *    ~~ wipe from-right (15 frames) ~~
 * Scene 3: Solution         180 frames (6s)    Logo + product name reveal
 *    ~~ wipe from-bottom-left (15 frames) ~~
 * Scene 4: Live Demo        432 frames (14.4s) Chat UI in action (HERO)
 *    ~~ wipe from-top (15 frames) ~~
 * Scene 5: Power Stats      165 frames (5.5s)  3 animated impact stats
 *    ~~ fade (12 frames) ~~
 * Scene 6: CTA              192 frames (6.4s)  GitHub URL + brand
 *
 * Content: 150+150+180+432+165+192 = 1269
 * Transitions: 12+15+15+15+12 = 69
 * Effective: 1269 - 69 = 1200 frames
 */

export const PromoVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0f" }}>
      <Audio src={staticFile("audio.mp3")} />
      <TransitionSeries>
        {/* Scene 1: HOOK */}
        <TransitionSeries.Sequence durationInFrames={150}>
          <HookScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 12 })}
        />

        {/* Scene 2: SCREENSHOT SHOWCASE */}
        <TransitionSeries.Sequence durationInFrames={150}>
          <ScreenshotShowcase />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        {/* Scene 3: SOLUTION REVEAL */}
        <TransitionSeries.Sequence durationInFrames={180}>
          <SolutionReveal />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-bottom-left" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        {/* Scene 4: LIVE DEMO (hero) */}
        <TransitionSeries.Sequence durationInFrames={432}>
          <LiveDemo />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-top" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        {/* Scene 5: POWER STATS */}
        <TransitionSeries.Sequence durationInFrames={165}>
          <PowerStats />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 12 })}
        />

        {/* Scene 6: CTA */}
        <TransitionSeries.Sequence durationInFrames={192}>
          <CallToAction />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
