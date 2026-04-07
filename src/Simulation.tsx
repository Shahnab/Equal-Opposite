import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Text } from '@react-three/drei';

const NUM_POINTS = 60;
const CIRCLE_RADIUS = 10;
const BALL_SPEED = 12;
const L_MAX = 4.0; // Maximum length the arrows can stretch
const R_BOUNCE = CIRCLE_RADIUS - 2.0; // The invisible inner boundary where balls bounce

export function Simulation() {
  const balls = useRef(
    Array.from({ length: 4 }).map(() => {
      const radius = 0.3;
      return {
        position: new THREE.Vector2(
          (Math.random() - 0.5) * R_BOUNCE,
          (Math.random() - 0.5) * R_BOUNCE
        ),
        velocity: new THREE.Vector2(
          Math.random() - 0.5,
          Math.random() - 0.5
        ).normalize().multiplyScalar(BALL_SPEED),
        radius,
        mass: Math.PI * radius * radius
      };
    })
  );

  const boundaryPoints = useMemo(() => {
    const pts = [];
    for (let i = 0; i < NUM_POINTS; i++) {
      const angle = (i / NUM_POINTS) * Math.PI * 2;
      pts.push({
        pos: new THREE.Vector2(Math.cos(angle) * CIRCLE_RADIUS, Math.sin(angle) * CIRCLE_RADIUS),
        angle
      });
    }
    return pts;
  }, []);

  const ballRefs = useRef<THREE.Mesh[]>([]);
  const arrowRefs = useRef<THREE.Group[]>([]);

  const MAX_IMPACTS = 15;
  const impacts = useRef(Array.from({ length: MAX_IMPACTS }).map(() => ({
    active: false,
    pos: new THREE.Vector3(),
    force: 0,
    age: 0,
    groupRef: null as THREE.Group | null,
    textRef: null as any
  })));

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);

    // Update balls
    for (let i = 0; i < balls.current.length; i++) {
      const ball = balls.current[i];

      // Move in straight lines for a sharp "jumping" feel
      ball.position.addScaledVector(ball.velocity, dt);

      // Boundary collision (bouncing off the inner invisible boundary)
      if (ball.position.length() > R_BOUNCE - ball.radius) {
        const normal = ball.position.clone().normalize();
        ball.position.copy(normal.clone().multiplyScalar(R_BOUNCE - ball.radius));
        
        const vIn = ball.velocity.clone();
        
        // Instead of a standard reflection, the bars "push" the ball towards the center
        const speed = ball.velocity.length();
        const toCenter = ball.position.clone().negate().normalize();
        
        // Add a slight random spread so they don't all perfectly cross the exact center
        toCenter.x += (Math.random() - 0.5) * 0.5;
        toCenter.y += (Math.random() - 0.5) * 0.5;
        toCenter.normalize();
        
        ball.velocity.copy(toCenter.multiplyScalar(speed));
        
        const vOut = ball.velocity.clone();
        const impulse = vOut.sub(vIn).multiplyScalar(ball.mass);
        const forceMag = impulse.length() * 80; // Scaled for visual impact
        
        const impact = impacts.current.find(i => !i.active);
        if (impact) {
          impact.active = true;
          impact.age = 0;
          impact.pos.set(ball.position.x, ball.position.y, 0);
          impact.force = forceMag;
          if (impact.textRef) {
            impact.textRef.text = `${forceMag.toFixed(0)} N`;
            if (typeof impact.textRef.sync === 'function') impact.textRef.sync();
          }
        }
      }

      // Ball-ball collision
      for (let j = i + 1; j < balls.current.length; j++) {
        const other = balls.current[j];
        const dist = ball.position.distanceTo(other.position);
        const minDist = ball.radius + other.radius;
        if (dist < minDist) {
          const normal = other.position.clone().sub(ball.position).normalize();
          const relVel = ball.velocity.clone().sub(other.velocity);
          const speed = relVel.dot(normal);
          if (speed > 0) {
            const impulseMag = (2 * speed) / (ball.mass + other.mass);
            ball.velocity.sub(normal.clone().multiplyScalar(impulseMag * other.mass));
            other.velocity.add(normal.clone().multiplyScalar(impulseMag * ball.mass));
            
            const forceMag = impulseMag * ball.mass * other.mass * 80;
            const midPoint = ball.position.clone().add(other.position).multiplyScalar(0.5);
            
            const impact = impacts.current.find(i => !i.active);
            if (impact) {
              impact.active = true;
              impact.age = 0;
              impact.pos.set(midPoint.x, midPoint.y, 0);
              impact.force = forceMag;
              if (impact.textRef) {
                impact.textRef.text = `${forceMag.toFixed(0)} N`;
                if (typeof impact.textRef.sync === 'function') impact.textRef.sync();
              }
            }
          }
          const overlap = minDist - dist;
          ball.position.sub(normal.clone().multiplyScalar(overlap / 2));
          other.position.add(normal.clone().multiplyScalar(overlap / 2));
        }
      }

      if (ballRefs.current[i]) {
        ballRefs.current[i].position.set(ball.position.x, ball.position.y, 0);
      }
    }

    // Update arrows
    const headLength = 0.4;
    for (let i = 0; i < boundaryPoints.length; i++) {
      const ptData = boundaryPoints[i];
      const arrowGroup = arrowRefs.current[i];
      if (!arrowGroup) continue;

      // Find nearest ball
      let closestBall = balls.current[0];
      let minDist = ptData.pos.distanceTo(closestBall.position);

      for (let j = 1; j < balls.current.length; j++) {
        const dist = ptData.pos.distanceTo(balls.current[j].position);
        if (dist < minDist) {
          minDist = dist;
          closestBall = balls.current[j];
        }
      }

      // Point directly at the nearest ball
      const dir = closestBall.position.clone().sub(ptData.pos);
      const angle = Math.atan2(dir.y, dir.x);
      arrowGroup.rotation.z = angle;

      const distToSurface = minDist - closestBall.radius;
      
      // Core Video Mechanic: Arrows stretch to touch the ball, up to a maximum length.
      // When the ball is close, they touch it. When it's far, they stay at L_MAX.
      let totalLength = Math.min(L_MAX, distToSurface);
      totalLength = Math.max(0.1, totalLength); // Prevent zero/negative length

      const lineLength = Math.max(0.01, totalLength - headLength);

      const line = arrowGroup.children[0] as THREE.Mesh;
      line.scale.set(lineLength, 1, 1);
      line.position.set(lineLength / 2, 0, 0);

      const head = arrowGroup.children[1] as THREE.Mesh;
      head.position.set(lineLength + headLength / 2, 0, 0);
      head.rotation.z = -Math.PI / 2;

      // Visuals: Light up bright white when actively touching/catching the ball
      const isCatching = distToSurface <= L_MAX + 0.05;
      const targetColor = isCatching ? new THREE.Color('#ffffff') : new THREE.Color('#777777');
      const targetOpacity = isCatching ? 1.0 : 0.6;
      
      const lineMat = line.material as THREE.MeshBasicMaterial;
      lineMat.color.lerp(targetColor, 0.2);
      lineMat.opacity = THREE.MathUtils.lerp(lineMat.opacity, targetOpacity, 0.2);

      const headMat = head.material as THREE.MeshBasicMaterial;
      headMat.color.lerp(targetColor, 0.2);
    }
    
    // Update impacts
    impacts.current.forEach(impact => {
      if (impact.active) {
        impact.age += dt;
        if (impact.age > 1.5) {
          impact.active = false;
          if (impact.groupRef) impact.groupRef.visible = false;
        } else {
          if (impact.groupRef) {
            impact.groupRef.visible = true;
            impact.groupRef.position.copy(impact.pos);
          }
          if (impact.textRef) {
            // Gentle upward drift
            impact.textRef.position.y = impact.age * 0.4;
            // Smooth fade out over the 1.5s lifespan
            impact.textRef.fillOpacity = Math.max(0, 1.0 - (impact.age / 1.5));
          }
        }
      }
    });
  });

  return (
    <>
      {/* Boundary Points and Arrows */}
      <group>
        {boundaryPoints.map((pt, i) => (
          <group key={`pt-${i}`} position={[pt.pos.x, pt.pos.y, 0]}>
            <mesh>
              <circleGeometry args={[0.08, 16]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
            <group ref={(el) => (arrowRefs.current[i] = el!)}>
              {/* Line */}
              <mesh>
                <planeGeometry args={[1, 0.04]} />
                <meshBasicMaterial color="#777777" transparent opacity={0.6} toneMapped={false} />
              </mesh>
              {/* Arrowhead */}
              <mesh>
                <coneGeometry args={[0.15, 0.4, 16]} />
                <meshBasicMaterial color="#777777" toneMapped={false} />
              </mesh>
            </group>
          </group>
        ))}
      </group>

      {/* Balls */}
      {balls.current.map((ball, i) => (
        <mesh key={`ball-${i}`} ref={(el) => (ballRefs.current[i] = el!)}>
          <circleGeometry args={[ball.radius, 32]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      ))}

      {/* Impact Visualizations */}
      {impacts.current.map((impact, i) => (
        <group key={`impact-${i}`} visible={false} ref={el => (impact.groupRef = el)}>
          <Text
            ref={el => (impact.textRef = el)}
            position={[0, 0, 0]}
            fontSize={0.2}
            color="#aaaaaa"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.05}
          >
            0 N
          </Text>
        </group>
      ))}
    </>
  );
}
