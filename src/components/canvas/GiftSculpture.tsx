import { useMemo, type RefObject } from 'react';
import * as THREE from 'three';
import { WAX_SEALS, type BowStyle, type GiftCharm, type GiftLook } from '../../types/solsticio';
import { getGiftFinishTexture } from '../../utils/giftFinish';
import { giftLookOf } from '../../utils/giftLook';
import { getCottonPaperTextures } from '../../utils/proceduralTextures';

function RibbonMaterial({ color }: { color: string }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={0.24}
      metalness={0.18}
      sheen={0.92}
      sheenRoughness={0.22}
      clearcoat={0.35}
      clearcoatRoughness={0.2}
    />
  );
}

function PaperMaterial({ look }: { look: GiftLook }) {
  const cotton = useMemo(() => getCottonPaperTextures(), []);
  const finish = useMemo(
    () => getGiftFinishTexture(look.pattern, look.bodyColor),
    [look.pattern, look.bodyColor]
  );

  return (
    <meshPhysicalMaterial
      map={finish}
      color="#ffffff"
      bumpMap={cotton.bumpMap}
      bumpScale={0.004}
      roughnessMap={cotton.roughnessMap}
      roughness={0.76}
      clearcoat={0.08}
      clearcoatRoughness={0.4}
    />
  );
}

/**
 * Creates a wide, tailored flat satin ribbon loop (Cartier / Jo Malone gift bow loop)
 * sitting flush on the lid surface (y >= 0) with realistic volume and zero wireframe gaps.
 */
let cachedSatinLoopGeom: THREE.BufferGeometry | null = null;
function getSatinBowLoopGeometry(): THREE.BufferGeometry {
  if (cachedSatinLoopGeom) return cachedSatinLoopGeom;

  // 2D teardrop loop profile in XY, extruded along Z for wide flat satin ribbon thickness
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.002);
  shape.bezierCurveTo(0.022, 0.036, 0.074, 0.044, 0.078, 0.018);
  shape.bezierCurveTo(0.081, -0.001, 0.038, 0.001, 0, 0.002);

  const hole = new THREE.Path();
  hole.moveTo(0.011, 0.006);
  hole.bezierCurveTo(0.028, 0.027, 0.064, 0.032, 0.067, 0.017);
  hole.bezierCurveTo(0.068, 0.006, 0.036, 0.005, 0.011, 0.006);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geom.translate(0, 0, -0.014);
  geom.computeVertexNormals();
  cachedSatinLoopGeom = geom;
  return geom;
}

/**
 * Tailored luxury satin bow + draped ribbon tails + ivory gift tag, flush on top of the lid (`y`).
 */
function LuxuryBow({
  style,
  color,
  y,
  scale = 1,
}: {
  style: BowStyle;
  color: string;
  y: number;
  scale?: number;
}) {
  const loopGeom = useMemo(() => getSatinBowLoopGeometry(), []);

  if (style === 'sin') return null;

  if (style === 'roseton') {
    return (
      <group position={[0, y, 0]} scale={scale}>
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh
              key={i}
              geometry={loopGeom}
              rotation={[0, a, 0.08]}
              scale={[0.72, 0.78, 0.72]}
              castShadow
            >
              <RibbonMaterial color={color} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.012, 0]} scale={[1.15, 0.75, 1.15]} castShadow>
          <sphereGeometry args={[0.016, 16, 16]} />
          <RibbonMaterial color={color} />
        </mesh>
      </group>
    );
  }

  if (style === 'nudo') {
    return (
      <group position={[0, y, 0]} scale={scale}>
        {/* Minimalist folded satin knot + two flat tailored tails */}
        <mesh position={[0, 0.009, 0]} scale={[1.3, 0.65, 1.1]} castShadow>
          <sphereGeometry args={[0.016, 16, 16]} />
          <RibbonMaterial color={color} />
        </mesh>
        <mesh position={[-0.036, 0.0025, 0.016]} rotation={[0, -0.38, 0]} castShadow>
          <boxGeometry args={[0.062, 0.0035, 0.022]} />
          <RibbonMaterial color={color} />
        </mesh>
        <mesh position={[0.036, 0.0025, 0.016]} rotation={[0, 0.38, 0]} castShadow>
          <boxGeometry args={[0.062, 0.0035, 0.022]} />
          <RibbonMaterial color={color} />
        </mesh>
      </group>
    );
  }

  // Default 'lazo': Plump 4-loop couture satin bow + flat draped tails + ivory cotton gift card
  return (
    <group position={[0, y, 0]} scale={scale}>
      {/* Gathered Satin Center Knot */}
      <mesh position={[0, 0.013, 0]} scale={[1.05, 0.82, 1.12]} castShadow>
        <sphereGeometry args={[0.017, 16, 16]} />
        <RibbonMaterial color={color} />
      </mesh>

      {/* Primary Left & Right Wide Satin Loops */}
      <mesh geometry={loopGeom} rotation={[0, 0.14, 0]} castShadow>
        <RibbonMaterial color={color} />
      </mesh>
      <mesh geometry={loopGeom} rotation={[0, Math.PI - 0.14, 0]} castShadow>
        <RibbonMaterial color={color} />
      </mesh>

      {/* Secondary Diagonal Fullness Loops */}
      <mesh
        geometry={loopGeom}
        rotation={[0, -0.42, 0.06]}
        scale={[0.82, 0.86, 0.78]}
        castShadow
      >
        <RibbonMaterial color={color} />
      </mesh>
      <mesh
        geometry={loopGeom}
        rotation={[0, Math.PI + 0.42, 0.06]}
        scale={[0.82, 0.86, 0.78]}
        castShadow
      >
        <RibbonMaterial color={color} />
      </mesh>

      {/* Flat Draped Satin Ribbon Tails resting flush on the lid */}
      <mesh position={[-0.038, 0.0022, 0.034]} rotation={[0, -0.58, 0]} castShadow>
        <boxGeometry args={[0.072, 0.003, 0.022]} />
        <RibbonMaterial color={color} />
      </mesh>
      <mesh position={[0.038, 0.0022, 0.034]} rotation={[0, 0.58, 0]} castShadow>
        <boxGeometry args={[0.072, 0.003, 0.022]} />
        <RibbonMaterial color={color} />
      </mesh>

      {/* Tactile Ivory Cotton Gift Tag with 24k Gold Eyelet resting flush on lid */}
      <group position={[0.056, 0.0025, -0.038]} rotation={[0, -0.45, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.064, 0.0028, 0.036]} />
          <meshStandardMaterial color="#f7f2e7" roughness={0.76} />
        </mesh>
        <mesh position={[-0.023, 0.0018, 0]}>
          <cylinderGeometry args={[0.0038, 0.0038, 0.002, 12]} />
          <meshStandardMaterial color="#d6b26a" metalness={0.92} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Optional Charm tucked neatly on the lid surface beside the bow (never floating in mid-air!)
 */
function LidCharm({
  charm,
  color,
  y,
}: {
  charm: GiftCharm;
  color: string;
  y: number;
}) {
  if (charm === 'ninguno') return null;

  if (charm === 'estrella') {
    return (
      <mesh
        position={[-0.058, y + 0.007, -0.036]}
        rotation={[Math.PI * 0.5, 0, 0.35]}
        scale={[1, 1, 0.38]}
        castShadow
      >
        <octahedronGeometry args={[0.022, 0]} />
        <meshStandardMaterial color={color} metalness={0.92} roughness={0.18} />
      </mesh>
    );
  }

  if (charm === 'campana') {
    return (
      <group
        position={[-0.058, y + 0.011, -0.036]}
        rotation={[1.32, 0.25, -0.4]}
      >
        <mesh castShadow>
          <coneGeometry args={[0.015, 0.026, 16]} />
          <meshStandardMaterial color={color} metalness={0.92} roughness={0.16} />
        </mesh>
        <mesh position={[0, -0.014, 0]}>
          <sphereGeometry args={[0.0048, 10, 10]} />
          <meshStandardMaterial color="#f4efe4" metalness={0.5} roughness={0.25} />
        </mesh>
      </group>
    );
  }

  // 'ramita': Delicate winter pine & berry sprig tucked under the ribbon knot
  return (
    <group position={[-0.052, y + 0.005, -0.032]} rotation={[0, 0.6, 0]}>
      <mesh rotation={[0, 0, Math.PI * 0.5]} castShadow>
        <cylinderGeometry args={[0.0025, 0.003, 0.064, 8]} />
        <meshStandardMaterial color="#35523a" roughness={0.68} />
      </mesh>
      <mesh position={[-0.012, 0.003, 0.008]} scale={[1.5, 0.5, 0.8]} castShadow>
        <sphereGeometry args={[0.009, 10, 10]} />
        <meshStandardMaterial color="#2b4731" roughness={0.6} />
      </mesh>
      <mesh position={[0.006, 0.005, -0.005]}>
        <sphereGeometry args={[0.0055, 10, 10]} />
        <meshStandardMaterial color="#96262c" roughness={0.32} />
      </mesh>
    </group>
  );
}

/**
 * Embossed Wax Seal Medallion aligned cleanly to its mounting surface normal.
 */
function WaxSeal({
  look,
  position,
  rotation = [Math.PI / 2, 0, 0],
  scale = 1,
}: {
  look: GiftLook;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  const wax = WAX_SEALS[look.seal].waxHex;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh castShadow>
        <cylinderGeometry args={[0.026, 0.029, 0.007, 24]} />
        <meshPhysicalMaterial color={wax} roughness={0.34} clearcoat={0.52} />
      </mesh>
      <mesh position={[0, 0.0038, 0]}>
        <torusGeometry args={[0.019, 0.0025, 8, 24]} />
        <meshPhysicalMaterial color={wax} roughness={0.28} clearcoat={0.6} />
      </mesh>
    </group>
  );
}

/**
 * Flush zero-overflow ribbons for rectangular & square boxes (`atelier`, `cofre`).
 */
function BoxRibbons({
  look,
  w,
  h,
  d,
  isLid = false,
}: {
  look: GiftLook;
  w: number;
  h: number;
  d: number;
  isLid?: boolean;
}) {
  const bandW = 0.034;

  if (look.ribbonStyle === 'banda') {
    if (isLid) {
      return (
        <mesh castShadow>
          <boxGeometry args={[bandW, h + 0.0025, d + 0.0035]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
      );
    }
    return (
      <>
        <mesh castShadow>
          <boxGeometry args={[bandW, h + 0.002, d + 0.0035]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[w + 0.004, Math.min(0.036, h * 0.24), d + 0.004]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
      </>
    );
  }

  // 'diagonal' -> Rendered as Couture Twin Parallel Ribbons (100% flush, zero protruding spikes!)
  if (look.ribbonStyle === 'diagonal') {
    const offset = w * 0.21;
    return (
      <>
        <mesh position={[-offset, 0, 0]} castShadow>
          <boxGeometry args={[0.024, h + 0.0025, d + 0.0035]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
        <mesh position={[offset, 0, 0]} castShadow>
          <boxGeometry args={[0.024, h + 0.0025, d + 0.0035]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
      </>
    );
  }

  // Default 'cruz': Classic orthogonal crossed satin ribbons strictly bounded to [w, h, d]
  return (
    <>
      <mesh castShadow>
        <boxGeometry args={[w + 0.0035, h + 0.0025, bandW]} />
        <RibbonMaterial color={look.accentColor} />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[bandW, h + 0.0025, d + 0.0035]} />
        <RibbonMaterial color={look.accentColor} />
      </mesh>
    </>
  );
}

/**
 * Flush curved cylinder-arc ribbons for round cylindrical boxes (`hatbox`, `bombonera`).
 * Uses true cylindrical arc segments (`thetaStart, thetaLength`) so ribbons hug the curved wall
 * with ZERO rectangular planks sticking out past the cylinder!
 */
function RoundCylinderBodyRibbons({
  look,
  radius,
  height,
}: {
  look: GiftLook;
  radius: number;
  height: number;
}) {
  const r = radius + 0.0018;
  const arcSpan = 0.034 / radius; // exact angular width for a 3.4cm satin ribbon

  if (look.ribbonStyle === 'banda') {
    const bandH = Math.min(0.044, height * 0.3);
    return (
      <mesh castShadow>
        <cylinderGeometry args={[r, r, bandH, 48, 1, true]} />
        <RibbonMaterial color={look.accentColor} />
      </mesh>
    );
  }

  if (look.ribbonStyle === 'diagonal') {
    // Double parallel horizontal couture bands fitted strictly to cylinder height
    const bandH = Math.min(0.022, height * 0.16);
    const gap = Math.min(0.034, height * 0.22);
    return (
      <>
        <mesh position={[0, gap, 0]} castShadow>
          <cylinderGeometry args={[r, r, bandH, 48, 1, true]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
        <mesh position={[0, -gap, 0]} castShadow>
          <cylinderGeometry args={[r, r, bandH, 48, 1, true]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
      </>
    );
  }

  // 'cruz': 4 curved vertical satin straps flush along the cylinder wall at 0, 90, 180, 270 deg
  const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  return (
    <>
      {angles.map((theta, idx) => (
        <mesh key={idx} castShadow>
          <cylinderGeometry
            args={[r, r, height + 0.001, 10, 1, true, theta - arcSpan * 0.5, arcSpan]}
          />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
      ))}
    </>
  );
}

/**
 * Flush circular lid ribbons for round cylindrical boxes (`hatbox`, `bombonera`).
 * Top cross strips are mathematically chord-clamped (`sqrt(R^2 - halfWidth^2)`) so their corners
 * stay 100% inside the circular lid perimeter and join the 4 curved rim arcs seamlessly!
 */
function RoundCylinderLidRibbons({
  look,
  lidRadius,
  lidHeight,
}: {
  look: GiftLook;
  lidRadius: number;
  lidHeight: number;
}) {
  const r = lidRadius + 0.0018;
  const bandW = 0.034;
  const halfW = bandW * 0.5;
  const safeSpan = Math.sqrt(Math.max(0.01, lidRadius * lidRadius - halfW * halfW)) * 2;
  const arcSpan = bandW / lidRadius;

  if (look.ribbonStyle === 'cruz') {
    const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
    return (
      <>
        {/* Crossed flat satin bands strictly chord-fitted inside the circular top */}
        <mesh castShadow>
          <boxGeometry args={[safeSpan, lidHeight + 0.0022, bandW]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[bandW, lidHeight + 0.0022, safeSpan]} />
          <RibbonMaterial color={look.accentColor} />
        </mesh>
        {/* 4 curved vertical rim drops around the circular lid skirt */}
        {angles.map((theta, idx) => (
          <mesh key={idx} castShadow>
            <cylinderGeometry
              args={[r, r, lidHeight + 0.0015, 10, 1, true, theta - arcSpan * 0.5, arcSpan]}
            />
            <RibbonMaterial color={look.accentColor} />
          </mesh>
        ))}
      </>
    );
  }

  // For 'banda' and 'diagonal': clean satin trim band around the circular lid lip
  return (
    <mesh position={[0, -lidHeight * 0.18, 0]} castShadow>
      <cylinderGeometry args={[r, r, Math.min(0.016, lidHeight * 0.36), 48, 1, true]} />
      <RibbonMaterial color={look.accentColor} />
    </mesh>
  );
}

export function GiftSculpture({
  look: rawLook,
  lidRef,
  orbCrystalRef,
  innerGlowMatRef,
}: {
  look: GiftLook;
  lidRef?: RefObject<THREE.Group | null>;
  orbCrystalRef?: RefObject<THREE.Group | null>;
  innerGlowMatRef?: RefObject<THREE.MeshBasicMaterial | null>;
}) {
  const look = giftLookOf(rawLook);

  // 1. ORBE: Blown-Glass Optical Sphere with Crown Filigree & Inner Luminous Crystal
  if (look.archetype === 'orb') {
    const orbR = 0.205;
    return (
      <group>
        {/* Outer refractive crystal shell — castShadow disabled so inner golden core gleams unhindered */}
        <mesh receiveShadow>
          <sphereGeometry args={[orbR, 48, 48]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transmission={0.95}
            thickness={0.32}
            ior={1.48}
            attenuationColor={look.bodyColor}
            attenuationDistance={1.35}
            roughness={0.035}
            iridescence={look.pattern === 'constelacion' ? 0.45 : 0.22}
            iridescenceIOR={1.34}
            clearcoat={1}
            clearcoatRoughness={0.025}
            envMapIntensity={1.45}
          />
        </mesh>

        {/* Delicate jewelry meridian filigree hugging the glass sphere */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[orbR + 0.0012, 0.0038, 10, 64]} />
          <meshStandardMaterial color={look.accentColor} metalness={0.94} roughness={0.18} />
        </mesh>
        {look.ribbonStyle === 'cruz' && (
          <mesh>
            <torusGeometry args={[orbR + 0.0012, 0.0032, 10, 64]} />
            <meshStandardMaterial color={look.accentColor} metalness={0.94} roughness={0.18} />
          </mesh>
        )}

        {/* Inner Floating Luminous Crystal + Vellum Ring */}
        <group ref={orbCrystalRef}>
          <mesh scale={[0.062, 0.105, 0.062]}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial
              ref={innerGlowMatRef}
              color={[1.45, 1.18, 0.74]}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[0.45, 0.2, 0.65]}>
            <torusGeometry args={[0.076, 0.0042, 10, 36]} />
            <meshStandardMaterial
              color={look.accentColor}
              metalness={0.94}
              roughness={0.16}
              emissive={look.accentColor}
              emissiveIntensity={0.24}
            />
          </mesh>
        </group>

        {/* Brushed Metallic Crown Collar + Bail + Miniature Satin Bow */}
        <group position={[0, orbR * 0.95, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.038, 0.052, 0.028, 28]} />
            <meshStandardMaterial color={look.accentColor} metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.024, 0]}>
            <torusGeometry args={[0.018, 0.0038, 10, 24]} />
            <meshStandardMaterial color={look.accentColor} metalness={0.95} roughness={0.15} />
          </mesh>
          <LuxuryBow style={look.bowStyle} color={look.accentColor} y={0.014} scale={0.72} />
        </group>

        {/* Flush Wax Medallion aligned to sphere normal at front-right latitude */}
        <WaxSeal
          look={look}
          position={[0, 0.038, orbR + 0.001]}
          rotation={[Math.PI * 0.5 - 0.18, 0, 0]}
          scale={0.82}
        />
      </group>
    );
  }

  // 2. HEXAGONAL PRISMA ('prisma'): 6-sided box using exact hexagon apothem (`r * cos(30deg)`)
  if (look.archetype === 'prisma') {
    const r = 0.215;
    const h = 0.27;
    const lidR = r + 0.011;
    const lidH = 0.052;
    const apothem = r * Math.cos(Math.PI / 6);
    const lidApothem = lidR * Math.cos(Math.PI / 6);

    return (
      <group>
        <group position={[0, -0.01, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[r, r, h, 6]} />
            <PaperMaterial look={look} />
          </mesh>
          {/* Flush ribbon hugging opposite flat hexagon faces (at 30deg / 90deg) */}
          <mesh rotation={[0, Math.PI / 6, 0]} castShadow>
            <boxGeometry args={[0.032, h + 0.002, apothem * 2 + 0.003]} />
            <RibbonMaterial color={look.accentColor} />
          </mesh>
          {look.ribbonStyle === 'cruz' && (
            <mesh rotation={[0, -Math.PI / 6, 0]} castShadow>
              <boxGeometry args={[0.032, h + 0.002, apothem * 2 + 0.003]} />
              <RibbonMaterial color={look.accentColor} />
            </mesh>
          )}
        </group>

        <mesh position={[0, h * 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[r * 0.76, 6]} />
          <meshBasicMaterial ref={innerGlowMatRef} color={[0.4, 0.3, 0.15]} toneMapped={false} />
        </mesh>

        {/* Flush Wax Seal centered on front flat hexagon face (30deg normal) */}
        <WaxSeal
          look={look}
          position={[Math.sin(Math.PI / 6) * (apothem + 0.002), 0, Math.cos(Math.PI / 6) * (apothem + 0.002)]}
          rotation={[Math.PI / 2, 0, -Math.PI / 6]}
          scale={0.88}
        />

        <group ref={lidRef}>
          <group position={[0, h * 0.5 - 0.004, 0]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[lidR, lidR, lidH, 6]} />
              <PaperMaterial look={look} />
            </mesh>
            <mesh rotation={[0, Math.PI / 6, 0]} castShadow>
              <boxGeometry args={[0.032, lidH + 0.0022, lidApothem * 2 + 0.003]} />
              <RibbonMaterial color={look.accentColor} />
            </mesh>
            {look.ribbonStyle === 'cruz' && (
              <mesh rotation={[0, -Math.PI / 6, 0]} castShadow>
                <boxGeometry args={[0.032, lidH + 0.0022, lidApothem * 2 + 0.003]} />
                <RibbonMaterial color={look.accentColor} />
              </mesh>
            )}
            <LuxuryBow style={look.bowStyle} color={look.accentColor} y={lidH * 0.5} scale={0.94} />
            <LidCharm charm={look.charm} color={look.accentColor} y={lidH * 0.5} />
          </group>
        </group>
      </group>
    );
  }

  // 3. ROUND CYLINDRICAL BOXES ('hatbox' / Maison & 'bombonera') — Zero protruding corners!
  if (look.archetype === 'hatbox' || look.archetype === 'bombonera') {
    const r = look.archetype === 'bombonera' ? 0.23 : 0.215;
    const h = look.archetype === 'bombonera' ? 0.175 : 0.29;
    const lidR = r + 0.011;
    const lidH = look.archetype === 'bombonera' ? 0.046 : 0.056;

    return (
      <group>
        <group position={[0, -0.01, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[r, r, h, 48]} />
            <PaperMaterial look={look} />
          </mesh>
          <RoundCylinderBodyRibbons look={look} radius={r} height={h} />
        </group>

        <mesh position={[0, h * 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[r * 0.82, 32]} />
          <meshBasicMaterial ref={innerGlowMatRef} color={[0.4, 0.3, 0.15]} toneMapped={false} />
        </mesh>

        <WaxSeal
          look={look}
          position={[0, -0.01, r + 0.002]}
          scale={look.archetype === 'bombonera' ? 0.82 : 0.92}
        />

        <group ref={lidRef}>
          <group position={[0, h * 0.5 - 0.004, 0]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[lidR, lidR, lidH, 48]} />
              <PaperMaterial look={look} />
            </mesh>
            <RoundCylinderLidRibbons look={look} lidRadius={lidR} lidHeight={lidH} />
            <LuxuryBow style={look.bowStyle} color={look.accentColor} y={lidH * 0.5} />
            <LidCharm charm={look.charm} color={look.accentColor} y={lidH * 0.5} />
          </group>
        </group>
      </group>
    );
  }

  // 4. SQUARE & RECTANGULAR LUXURY BOXES ('atelier' & 'cofre')
  const w = look.archetype === 'cofre' ? 0.46 : 0.38;
  const h = look.archetype === 'cofre' ? 0.195 : 0.295;
  const d = look.archetype === 'cofre' ? 0.3 : 0.38;
  const lidH = look.archetype === 'cofre' ? 0.048 : 0.058;
  const lidW = w + 0.018;
  const lidD = d + 0.018;

  return (
    <group>
      <group position={[0, -0.012, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <PaperMaterial look={look} />
        </mesh>
        <BoxRibbons look={look} w={w} h={h} d={d} />
      </group>

      <mesh position={[0, h * 0.38, 0]}>
        <boxGeometry args={[w * 0.82, 0.02, d * 0.82]} />
        <meshBasicMaterial ref={innerGlowMatRef} color={[0.4, 0.3, 0.15]} toneMapped={false} />
      </mesh>

      <WaxSeal
        look={look}
        position={[w * 0.24, -0.012, d * 0.5 + 0.003]}
        scale={0.86}
      />

      <group ref={lidRef}>
        <group position={[0, h * 0.5 - 0.004, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[lidW, lidH, lidD]} />
            <PaperMaterial look={look} />
          </mesh>
          <BoxRibbons look={look} w={lidW} h={lidH} d={lidD} isLid />
          <LuxuryBow style={look.bowStyle} color={look.accentColor} y={lidH * 0.5} />
          <LidCharm charm={look.charm} color={look.accentColor} y={lidH * 0.5} />
        </group>
      </group>
    </group>
  );
}
