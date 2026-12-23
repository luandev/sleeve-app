import { registerRootComponent } from "expo";
import { FixtureGallery } from "./FixtureGallery";
import HardwareSceneGallery, { type HardwareScene } from './HardwareSceneGallery';

const hardware = (globalThis as typeof globalThis & {
  __SLEEVE_HARDWARE_SCENE__?: HardwareScene;
}).__SLEEVE_HARDWARE_SCENE__;
registerRootComponent(hardware ? () => <HardwareSceneGallery scene={hardware} /> : FixtureGallery);
