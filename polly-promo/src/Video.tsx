import React from "react";
import { AbsoluteFill } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { wipe } from "@remotion/transitions/wipe";
import { fade } from "@remotion/transitions/fade";
import { HookScene } from "./scenes/HookScene";
import { SolutionReveal } from "./scenes/SolutionReveal";
import { LiveDemo } from "./scenes/LiveDemo";
import { PowerStats } from "./scenes/PowerStats";
import { CallToAction } from "./scenes/CallToAction";

/*
 * Video timeline (40 seconds @ 30fps = 1200 frames):
 *
 * Scene 1: Hook           150 frames (5s)    Kinetic typography pain point
 *    ~~ wipe from-right (15 frames) ~~
 * Scene 2: Solution       195 frames (6.5s)  Logo + product name reveal
 *    ~~ wipe from-bottom-left (15 frames) ~~
 * Scene 3: Live Demo      555 frames (18.5s) Chat UI in action (HERO)
 *    ~~ wipe from-top (15 frames) ~~
 * Scene 4: Power Stats    165 frames (5.5s)  3 animated impact stats
 *    ~~ fade (12 frames) ~~
 * Scene 5: CTA            192 frames (6.4s)  GitHub URL + brand
 *
 * Total: 1257 - 57 overlap = 1200 frames
 */

export const PromoVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0f" }}>
      <TransitionSeries>
        {/* Scene 1: HOOK */}
        <TransitionSeries.Sequence durationInFrames={150}>
          <HookScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        {/* Scene 2: SOLUTION REVEAL */}
        <TransitionSeries.Sequence durationInFrames={195}>
          <SolutionReveal />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-bottom-left" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        {/* Scene 3: LIVE DEMO (hero) */}
        <TransitionSeries.Sequence durationInFrames={555}>
          <LiveDemo />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-top" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        {/* Scene 4: POWER STATS */}
        <TransitionSeries.Sequence durationInFrames={165}>
          <PowerStats />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 12 })}
        />

        {/* Scene 5: CTA */}
        <TransitionSeries.Sequence durationInFrames={192}>
          <CallToAction />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
