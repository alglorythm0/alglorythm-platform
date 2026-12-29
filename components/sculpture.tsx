import { Canvas, useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { useRef } from 'react'
import type { Group } from 'three'
function Chrome() {
  const ref = useRef<Group>(null!)
  useFrame(({ clock, pointer, size, camera }) => {
    if (camera.zoom !== size.width / 4) {
      camera.zoom = size.width / 4
      camera.updateProjectionMatrix()
    }
    ref.current.rotation.set(0.52 + pointer.y, clock.elapsedTime * 0.45 + pointer.x, 0.28)
  })
  return (
    <group ref={ref}>
      {Array.from({ length: 5 }, (_, i) => (
        <RoundedBox
          key={i}
          rotation={[0, 0, (i * Math.PI) / 5]}
          args={[0.48, 3.2, 0.55]}
          radius={0.085}
          smoothness={2}
        >
          <meshStandardMaterial color="#deddeb" roughness={0.21} metalness={0.72} />
        </RoundedBox>
      ))}
    </group>
  )
}
export default function Sculpture() {
  return (
    <Canvas dpr={[1, 1.4]} orthographic camera={{ position: [0, 0, 6], zoom: 22 }}>
      <ambientLight intensity={0.48} />
      <directionalLight position={[2, 5, 4]} intensity={5} />
      <directionalLight position={[-4, -2, 1]} color="#c4b5fd" intensity={6} />
      <Chrome />
    </Canvas>
  )
}
