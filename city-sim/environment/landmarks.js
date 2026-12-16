export const LANDMARKS = [
  {
    id: 'lotus-tower',
    name: 'Colombo Lotus Tower',
    meshName: 'Colombo Lotus Tower',
    desc: 'Iconic 104 m telecommunications & observation spire rising above Colombo.',
    focusTarget: [25, 42, -4.5],
    cameraDistance: 145
  },
  {
    id: 'sigiriya',
    name: 'Sigiriya Rock Fortress',
    meshName: 'Sigiriya and water gardens',
    desc: 'Ancient 5th-century rock citadel surrounded by symmetrical water gardens.',
    focusTarget: [-90.9, 24, -92.1],
    cameraDistance: 135
  },
  {
    id: 'nine-arch',
    name: 'Nine Arch Bridge',
    meshName: 'Nine Arch Bridge and blue train',
    desc: 'Highland stone viaduct carrying the blue express train through the hills.',
    focusTarget: [95, 14, -88],
    cameraDistance: 130
  },
  {
    id: 'galle-fort',
    name: 'Galle Fort & Lighthouse',
    meshName: 'Galle Fort and lighthouse',
    desc: 'Historic coastal ramparts and whitewashed harbour lighthouse.',
    focusTarget: [99, 16, 118.5],
    cameraDistance: 135
  },
  {
    id: 'skybridge',
    name: 'Curved Skybridge Towers',
    meshName: 'Colombo - curved skybridge towers',
    desc: 'Twin curved commercial towers linked by a high-altitude skybridge.',
    focusTarget: [75, 32, -27],
    cameraDistance: 130
  },
  {
    id: 'lattice',
    name: 'Inclined Lattice Towers',
    meshName: 'Colombo - inclined lattice towers',
    desc: 'Slanted structural steel diagrid towers overlooking the central avenue.',
    focusTarget: [-25, 38, -27],
    cameraDistance: 135
  },
  {
    id: 'old-parliament',
    name: 'Old Parliament Colonnade',
    meshName: 'Old Parliament - colonnade',
    desc: 'Neoclassical seaside colonnade facing the western promenade.',
    focusTarget: [-75, 10, 15],
    cameraDistance: 115
  },
  {
    id: 'independence',
    name: 'Independence Memorial Hall',
    meshName: 'Independence Memorial - open pavilion',
    desc: 'Open pillared stone pavilion set in the civic ceremonial grounds.',
    focusTarget: [25, 10, 57],
    cameraDistance: 115
  },
  {
    id: 'fort-exchange',
    name: 'Fort Domed Exchange',
    meshName: 'Fort - domed exchange',
    desc: 'Heritage domed financial exchange in the eastern commercial district.',
    focusTarget: [125, 12, 15],
    cameraDistance: 115
  },
  {
    id: 'wheel',
    name: 'Coastal Observation Wheel',
    meshName: 'Observation wheel',
    desc: 'Waterfront observation wheel overlooking the southern bay.',
    focusTarget: [-130, 16.5, 92],
    cameraDistance: 110
  }
];

export const LANDMARK_BY_MESH = new Map(LANDMARKS.map(l => [l.meshName, l]));
