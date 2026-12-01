/* ============================================================
   LUMICHROME — Gradient Studio Presets
   ============================================================ */

export const DEFAULT_GRADIENT_PRESETS = [
  {
    id: 'preset-aurora',
    name: 'Polar Aurora',
    category: 'Aurora',
    type: 'warp',
    angle: 135,
    warpIntensity: 48,
    warpSize: 42,
    noiseIntensity: 14,
    smoothness: 75,
    stops: [
      { hex: '#091540', pos: 0, alpha: 100, locked: false },
      { hex: '#18BD76', pos: 40, alpha: 100, locked: false },
      { hex: '#3D5AF1', pos: 72, alpha: 100, locked: false },
      { hex: '#A7FFEB', pos: 100, alpha: 100, locked: false }
    ],
    points: [
      { x: 0.18, y: 0.25, hex: '#091540', alpha: 100, radius: 0.55, strength: 1.1 },
      { x: 0.52, y: 0.45, hex: '#18BD76', alpha: 100, radius: 0.55, strength: 1.2 },
      { x: 0.82, y: 0.28, hex: '#3D5AF1', alpha: 100, radius: 0.5, strength: 1.0 },
      { x: 0.48, y: 0.82, hex: '#A7FFEB', alpha: 100, radius: 0.48, strength: 0.9 }
    ]
  },
  {
    id: 'preset-sunset',
    name: 'Solar Horizon',
    category: 'Sunset',
    type: 'linear',
    angle: 145,
    noiseIntensity: 6,
    stops: [
      { hex: '#FF5E62', pos: 0, alpha: 100, locked: false },
      { hex: '#FF9966', pos: 42, alpha: 100, locked: false },
      { hex: '#F2C400', pos: 78, alpha: 100, locked: false },
      { hex: '#3D2C8D', pos: 100, alpha: 100, locked: false }
    ]
  },
  {
    id: 'preset-ocean',
    name: 'Abyssal Tide',
    category: 'Ocean',
    type: 'radial',
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    centerX: 32,
    centerY: 28,
    noiseIntensity: 4,
    stops: [
      { hex: '#72EFDD', pos: 0, alpha: 100, locked: false },
      { hex: '#2EC4B6', pos: 35, alpha: 100, locked: false },
      { hex: '#1D3557', pos: 75, alpha: 100, locked: false },
      { hex: '#0B132B', pos: 100, alpha: 100, locked: false }
    ]
  },
  {
    id: 'preset-cosmic',
    name: 'Cosmic Berry',
    category: 'Cosmic',
    type: 'warp',
    warpIntensity: 42,
    warpSize: 50,
    noiseIntensity: 18,
    smoothness: 70,
    stops: [
      { hex: '#EB4679', pos: 0, alpha: 100, locked: false },
      { hex: '#051681', pos: 25, alpha: 100, locked: false },
      { hex: '#EE7F7D', pos: 50, alpha: 100, locked: false },
      { hex: '#265BC9', pos: 75, alpha: 100, locked: false },
      { hex: '#C25EA5', pos: 100, alpha: 100, locked: false }
    ],
    points: [
      { x: 0.14, y: 0.18, hex: '#EB4679', alpha: 100, radius: 0.55, strength: 1.1 },
      { x: 0.45, y: 0.18, hex: '#051681', alpha: 100, radius: 0.52, strength: 1.2 },
      { x: 0.82, y: 0.2, hex: '#EE7F7D', alpha: 100, radius: 0.5, strength: 1.0 },
      { x: 0.16, y: 0.62, hex: '#265BC9', alpha: 100, radius: 0.55, strength: 1.1 },
      { x: 0.52, y: 0.78, hex: '#C25EA5', alpha: 100, radius: 0.58, strength: 1.1 },
      { x: 0.82, y: 0.64, hex: '#7961D3', alpha: 100, radius: 0.55, strength: 1.0 }
    ]
  },
  {
    id: 'preset-pastel',
    name: 'Chalk Mist',
    category: 'Pastel',
    type: 'mesh',
    noiseIntensity: 8,
    smoothness: 80,
    stops: [
      { hex: '#FFD6E0', pos: 0, alpha: 100, locked: false },
      { hex: '#C1FBA4', pos: 33, alpha: 100, locked: false },
      { hex: '#7BF1A8', pos: 66, alpha: 100, locked: false },
      { hex: '#90F1EF', pos: 100, alpha: 100, locked: false }
    ],
    points: [
      { x: 0.2, y: 0.2, hex: '#FFD6E0', alpha: 100, radius: 0.65, strength: 1.0 },
      { x: 0.8, y: 0.2, hex: '#FFEF9F', alpha: 100, radius: 0.65, strength: 1.0 },
      { x: 0.2, y: 0.8, hex: '#90F1EF', alpha: 100, radius: 0.65, strength: 1.0 },
      { x: 0.8, y: 0.8, hex: '#C1FBA4', alpha: 100, radius: 0.65, strength: 1.0 }
    ]
  },
  {
    id: 'preset-neon',
    name: 'Acid Voltage',
    category: 'Neon',
    type: 'conic',
    angle: 45,
    centerX: 50,
    centerY: 50,
    noiseIntensity: 5,
    stops: [
      { hex: '#D8F20A', pos: 0, alpha: 100, locked: false },
      { hex: '#00F5D4', pos: 33, alpha: 100, locked: false },
      { hex: '#F15BB5', pos: 66, alpha: 100, locked: false },
      { hex: '#D8F20A', pos: 100, alpha: 100, locked: false }
    ]
  },
  {
    id: 'preset-vintage',
    name: 'Kodachrome 74',
    category: 'Vintage',
    type: 'linear',
    angle: 120,
    noiseIntensity: 18,
    stops: [
      { hex: '#E09F3E', pos: 0, alpha: 100, locked: false },
      { hex: '#9E2A2B', pos: 52, alpha: 100, locked: false },
      { hex: '#335C67', pos: 100, alpha: 100, locked: false }
    ]
  },
  {
    id: 'preset-dreamy',
    name: 'Lavender Cloud',
    category: 'Dreamy',
    type: 'warp',
    warpIntensity: 55,
    warpSize: 60,
    noiseIntensity: 10,
    smoothness: 85,
    stops: [
      { hex: '#FDE2E4', pos: 0, alpha: 100, locked: false },
      { hex: '#CDDAFD', pos: 50, alpha: 100, locked: false },
      { hex: '#B8B8FF', pos: 100, alpha: 100, locked: false }
    ],
    points: [
      { x: 0.25, y: 0.3, hex: '#FDE2E4', alpha: 100, radius: 0.6, strength: 1.0 },
      { x: 0.72, y: 0.35, hex: '#CDDAFD', alpha: 100, radius: 0.6, strength: 1.0 },
      { x: 0.48, y: 0.78, hex: '#B8B8FF', alpha: 100, radius: 0.6, strength: 1.0 }
    ]
  },
  {
    id: 'preset-metallic',
    name: 'Brushed Titanium',
    category: 'Metallic',
    type: 'linear',
    angle: 112,
    noiseIntensity: 12,
    stops: [
      { hex: '#2B2D42', pos: 0, alpha: 100, locked: false },
      { hex: '#8D99AE', pos: 32, alpha: 100, locked: false },
      { hex: '#EDF2F4', pos: 52, alpha: 100, locked: false },
      { hex: '#6C757D', pos: 75, alpha: 100, locked: false },
      { hex: '#1B1D26', pos: 100, alpha: 100, locked: false }
    ]
  },
  {
    id: 'preset-minimal',
    name: 'Warm Paper',
    category: 'Minimal',
    type: 'radial',
    radialShape: 'circle',
    radialSize: 'farthest-corner',
    centerX: 65,
    centerY: 30,
    noiseIntensity: 6,
    stops: [
      { hex: '#FAF7F0', pos: 0, alpha: 100, locked: false },
      { hex: '#E8E2D5', pos: 55, alpha: 100, locked: false },
      { hex: '#CFC7B8', pos: 100, alpha: 100, locked: false }
    ]
  },
  {
    id: 'preset-abstract',
    name: 'Bauhaus Signal',
    category: 'Abstract',
    type: 'conic',
    angle: 15,
    centerX: 42,
    centerY: 56,
    noiseIntensity: 4,
    stops: [
      { hex: '#F2C400', pos: 0, alpha: 100, locked: false },
      { hex: '#EF563B', pos: 28, alpha: 100, locked: false },
      { hex: '#3157D5', pos: 64, alpha: 100, locked: false },
      { hex: '#171717', pos: 86, alpha: 100, locked: false },
      { hex: '#F2C400', pos: 100, alpha: 100, locked: false }
    ]
  },
  {
    id: 'preset-mesh',
    name: 'Studio Mesh 04',
    category: 'Mesh',
    type: 'mesh',
    noiseIntensity: 10,
    smoothness: 75,
    stops: [
      { hex: '#FF595E', pos: 0, alpha: 100, locked: false },
      { hex: '#FFCA3A', pos: 33, alpha: 100, locked: false },
      { hex: '#1982C4', pos: 66, alpha: 100, locked: false },
      { hex: '#6A4C93', pos: 100, alpha: 100, locked: false }
    ],
    points: [
      { x: 0.18, y: 0.2, hex: '#FF595E', alpha: 100, radius: 0.62, strength: 1.1 },
      { x: 0.82, y: 0.22, hex: '#FFCA3A', alpha: 100, radius: 0.62, strength: 1.1 },
      { x: 0.22, y: 0.8, hex: '#1982C4', alpha: 100, radius: 0.62, strength: 1.1 },
      { x: 0.8, y: 0.78, hex: '#6A4C93', alpha: 100, radius: 0.62, strength: 1.1 }
    ]
  }
];
