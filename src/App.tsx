/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Canvas, useThree } from '@react-three/fiber';
import { Simulation } from './Simulation';
import { useEffect } from 'react';

function CameraHandler() {
  const { camera, size } = useThree();
  
  useEffect(() => {
    // We want the circle of diameter 20 to fit within the screen with some padding.
    // The visible width/height at distance 150 is 2 * 150 * Math.tan(fov / 2).
    // Let's adjust the FOV so that the circle always fits.
    const padding = 1.2; // 20% padding
    const targetSize = 20 * padding;
    
    const aspect = size.width / size.height;
    
    let fov = 10;
    if (aspect < 1) {
      // Portrait: width is the limiting factor
      // visibleWidth = visibleHeight * aspect = 2 * dist * Math.tan(fov/2) * aspect
      // targetSize = 2 * 150 * Math.tan(fov/2) * aspect
      // Math.tan(fov/2) = targetSize / (300 * aspect)
      fov = 2 * Math.atan(targetSize / (300 * aspect)) * (180 / Math.PI);
    } else {
      // Landscape: height is the limiting factor
      fov = 2 * Math.atan(targetSize / 300) * (180 / Math.PI);
    }
    
    // @ts-ignore
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }, [camera, size]);

  return null;
}

export default function App() {
  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-sans text-white">
      {/* UI Overlay */}
      <div className="absolute top-0 left-0 p-6 md:p-10 z-10 pointer-events-none">
        <h1 className="text-3xl md:text-5xl font-bold tracking-tighter">
          EQUAL & <span className="text-gray-500">OPPOSITE</span>
        </h1>
        <p className="text-xs md:text-sm text-gray-400 tracking-widest uppercase mt-2">THE SYMMETRY OF CONSEQUENCE</p>
      </div>

      <div className="absolute bottom-0 left-0 p-6 md:p-10 z-10 pointer-events-none max-w-sm">
        <p className="text-xs md:text-sm text-gray-500 leading-relaxed">
          For every intention cast into the void, an echo returns. The boundaries we push against are merely reflections of our own energy, maintaining the delicate equilibrium of existence.
        </p>
      </div>

      <div className="absolute bottom-0 right-0 p-6 md:p-10 z-10 pointer-events-none">
        <p className="text-sm md:text-base font-mono text-gray-500">&lt;/Shahnab&gt;</p>
      </div>

      {/* 3D Canvas */}
      <Canvas camera={{ position: [0, 0, 150] }}>
        <CameraHandler />
        <Simulation />
      </Canvas>
    </div>
  );
}
