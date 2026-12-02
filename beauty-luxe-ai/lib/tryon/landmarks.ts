// MediaPipe Face Mesh (478 nuqta) indekslari — tartiblangan konturlar

export const LIPS_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
export const LIPS_INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];

export const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
];

export const RIGHT_EYE = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
export const LEFT_EYE = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249];
export const RIGHT_BROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
export const LEFT_BROW = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
// Burun teshiklari (tonal krem tushmasligi uchun)
export const NOSTRIL_R = [98, 240, 64, 48, 115, 220, 45, 4, 275];
export const NOSTRIL_L = [327, 460, 294, 278, 344, 440, 275, 4, 45];

export const P = {
  noseTip: 1,
  noseBridge: 6,
  noseMid: 195,
  forehead: 151,
  foreheadTop: 10,
  chin: 152,
  chinMid: 199,
  cheekR: 205,
  cheekL: 425,
  cheekboneR: 116,
  cheekboneL: 345,
  underEyeR: 230,
  underEyeL: 450,
  templeR: 54,
  templeL: 284,
  jawR: 172,
  jawL: 397,
  sideR: 234,
  sideL: 454,
  hollowR: 147,
  hollowL: 376,
  upperLip: 13,
  lowerLip: 14,
  mouthR: 61,
  mouthL: 291,
  eyeOuterR: 33,
  eyeInnerR: 133,
  eyeOuterL: 263,
  eyeInnerL: 362
};

export type Pt = { x: number; y: number; z?: number };
