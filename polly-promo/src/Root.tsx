import { Composition } from "remotion";
import { PromoVideo } from "./Video";
import "./index.css";

export const Root: React.FC = () => {
  return (
    <Composition
      id="PromoVideo"
      component={PromoVideo}
      durationInFrames={1200}
      fps={30}
      width={1920}
      height={1080}
    />
  );
};
