import { ortonRadiusLimit } from "../render-preset-constants";

export const postBlurDownsampleFactor = 4;
export const ortonKernelPairLimit = Math.ceil(ortonRadiusLimit / postBlurDownsampleFactor / 2);
