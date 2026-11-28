import {
  Billboard,
  BillboardMode,
  ColliderLayer,
  EasingFunction,
  engine,
  Entity,
  InputAction,
  inputSystem,
  PointerEventType,
  Material,
  MaterialTransparencyMode,
  MeshCollider,
  MeshRenderer,
  pointerEventsSystem,
  TextShape,
  Transform,
  Tween,
  TweenLoop,
  TweenSequence
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { movePlayerTo } from '~system/RestrictedActions'
import {
  ARENA_RADIUS,
  ARENA_Y,
  BOSS_MAX_HP,
  CENTER_X,
  CENTER_Z,
  CORE_POS,
  HITS_PER_PHASE,
  INVULN_SECONDS,
  PAD_ANGLES,
  PAD_CHARGE_SECONDS,
  PAD_RADIUS,
  PAD_TRIGGER_RADIUS,
  PEDESTAL_RADIUS,
  PHASES,
  PLAYER_MAX_HP,
  SHIELD_GAP,
  SHIELD_RADIUS,
  SHIELD_SEGMENTS,
  SPAWN,
  STRIKE_MAX_DISTANCE,
  TILE_SIZE
} from './config'
import { game, showBanner, showHint } from './state'
import { sfx } from './sfx'

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const DEG = Math.PI / 180

function glow(e: Entity, rgb: Color3, intensity: number, alpha = 1) {
  Material.setPbrMaterial(e, {
    albedoColor: Color4.create(rgb.r * 0.3, rgb.g * 0.3, rgb.b * 0.3, alpha),
    emissiveColor: rgb,
    emissiveIntensity: intensity,
    metallic: 0,
    roughness: 1,
    transparencyMode: alpha < 1 ? MaterialTransparencyMode.MTM_ALPHA_BLEND : MaterialTransparencyMode.MTM_OPAQUE
  })
}

function metal(e: Entity, albedo: Color4, rim?: Color3, rimIntensity = 0.4) {
  Material.setPbrMaterial(e, {
    albedoColor: albedo,
    emissiveColor: rim ?? Color3.Black(),
    emissiveIntensity: rim ? rimIntensity : 0,
    metallic: 0.9,
    roughness: 0.35
  })
}

function box(pos: Vector3, scale: Vector3, parent?: Entity, rotY = 0): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position: pos, scale, rotation: Quaternion.fromEulerDegrees(0, rotY, 0), parent })
  MeshRenderer.setBox(e)
  return e
}

const PHASE_COLORS: Record<1 | 2 | 3, Color3> = {
  1: Color3.create(0.15, 0.95, 1.0), // cyan
  2: Color3.create(1.0, 0.62, 0.1), // amber
  3: Color3.create(1.0, 0.12, 0.55) // magenta
}
const DANGER = Color3.create(1, 0.1, 0.05)
const SPARK = Color3.create(1, 0.95, 0.4)

function playerPos(): Vector3 | null {
  if (!Transform.has(engine.PlayerEntity)) return null
  return Transform.get(engine.PlayerEntity).position
}

function polar(angleDeg: number, r: number, y: number): Vector3 {
  return Vector3.create(CENTER_X + Math.sin(angleDeg * DEG) * r, y, CENTER_Z + Math.cos(angleDeg * DEG) * r)
}

function teleport(pos: Vector3) {
  void movePlayerTo({
    newRelativePosition: pos,
    cameraTarget: Vector3.create(CENTER_X, ARENA_Y + 3, CENTER_Z)
  })
}

// ---------------------------------------------------------------------------
// Arena: floor tiles, pedestal, rim, void
// ---------------------------------------------------------------------------

type Tile = { e: Entity; x: number; z: number; safe: boolean; state: 'ok' | 'warn' | 'gone'; t: number }
const tiles: Tile[] = []

const TILE_ALBEDO = Color4.create(0.07, 0.08, 0.12, 1)
const TILE_RIM = Color3.create(0.1, 0.35, 0.5)

function tileMaterial(t: Tile) {
  if (t.state === 'warn') glow(t.e, DANGER, 2.2)
  else metal(t.e, TILE_ALBEDO, t.safe ? Color3.create(0.25, 0.25, 0.1) : TILE_RIM, 0.35)
}

function buildArena() {
  const pads = PAD_ANGLES.map((a) => polar(a, PAD_RADIUS, 0))
  const half = ARENA_RADIUS / TILE_SIZE
  for (let i = -Math.ceil(half); i < Math.ceil(half); i++) {
    for (let j = -Math.ceil(half); j < Math.ceil(half); j++) {
      const x = CENTER_X + (i + 0.5) * TILE_SIZE
      const z = CENTER_Z + (j + 0.5) * TILE_SIZE
      const d = Math.hypot(x - CENTER_X, z - CENTER_Z)
      if (d > ARENA_RADIUS - 0.4 || d < PEDESTAL_RADIUS - 1.2) continue
      const e = box(Vector3.create(x, ARENA_Y - 0.25, z), Vector3.create(TILE_SIZE - 0.08, 0.5, TILE_SIZE - 0.08))
      MeshCollider.setBox(e, ColliderLayer.CL_PHYSICS)
      const safe = pads.some((p) => Math.hypot(p.x - x, p.z - z) < 2.6)
      const t: Tile = { e, x, z, safe, state: 'ok', t: 0 }
      tileMaterial(t)
      tiles.push(t)
    }
  }

  // Central pedestal: a wall so nobody stands under the core.
  const ped = engine.addEntity()
  Transform.create(ped, {
    position: Vector3.create(CENTER_X, ARENA_Y + 0.6, CENTER_Z),
    scale: Vector3.create(PEDESTAL_RADIUS * 2, 2.2, PEDESTAL_RADIUS * 2)
  })
  MeshRenderer.setCylinder(ped, 0.5, 0.42)
  MeshCollider.setCylinder(ped, 0.5, 0.42, ColliderLayer.CL_PHYSICS)
  metal(ped, Color4.create(0.05, 0.05, 0.08, 1), Color3.create(0.2, 0.2, 0.35), 0.6)

  // Glowing ring on the pedestal top.
  const halo = engine.addEntity()
  Transform.create(halo, {
    position: Vector3.create(CENTER_X, ARENA_Y + 1.72, CENTER_Z),
    scale: Vector3.create(PEDESTAL_RADIUS * 1.7, 0.04, PEDESTAL_RADIUS * 1.7)
  })
  MeshRenderer.setCylinder(halo)
  glow(halo, PHASE_COLORS[1], 1.5)
  pedestalHalo = halo

  // Rim posts around the edge.
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * 360
    const p = polar(a, ARENA_RADIUS + 0.15, ARENA_Y + 0.35)
    const post = box(p, Vector3.create(0.18, 0.9, 0.18), undefined, a)
    glow(post, Color3.create(0.3, 0.5, 1), 1.2)
  }

  // The void: a dark plane far below with a red glow, plus drifting debris.
  const abyss = engine.addEntity()
  Transform.create(abyss, {
    position: Vector3.create(CENTER_X, 0.05, CENTER_Z),
    rotation: Quaternion.fromEulerDegrees(90, 0, 0),
    scale: Vector3.create(32, 32, 1)
  })
  MeshRenderer.setPlane(abyss)
  Material.setPbrMaterial(abyss, {
    albedoColor: Color4.create(0.02, 0, 0.02, 1),
    emissiveColor: Color3.create(0.35, 0.02, 0.08),
    emissiveIntensity: 0.6,
    roughness: 1,
    metallic: 0
  })
  for (let k = 0; k < 14; k++) {
    const a = k * 51
    const r = 3 + ((k * 7) % 12)
    const p = polar(a, r, 2 + ((k * 3) % 6))
    const s = 0.4 + ((k * 13) % 10) / 8
    const d = box(p, Vector3.create(s, s, s))
    metal(d, Color4.create(0.1, 0.1, 0.13, 1), Color3.create(0.4, 0.05, 0.1), 0.5)
    Tween.setRotateContinuous(d, Quaternion.fromEulerDegrees(20 + k, 35, 10), 10 + k * 2)
  }
}

let pedestalHalo: Entity

function restoreTiles() {
  for (const t of tiles) {
    if (t.state === 'ok') continue
    Tween.deleteFrom(t.e)
    Transform.getMutable(t.e).position = Vector3.create(t.x, ARENA_Y - 0.25, t.z)
    MeshCollider.setBox(t.e, ColliderLayer.CL_PHYSICS)
    t.state = 'ok'
    t.t = 0
    tileMaterial(t)
  }
}

// ---------------------------------------------------------------------------
// Spark pads
// ---------------------------------------------------------------------------

type Pad = { e: Entity; ring: Entity; pos: Vector3; active: boolean }
const pads: Pad[] = []

function buildPads() {
  for (const a of PAD_ANGLES) {
    const pos = polar(a, PAD_RADIUS, ARENA_Y)
    const e = engine.addEntity()
    Transform.create(e, { position: Vector3.create(pos.x, ARENA_Y + 0.03, pos.z), scale: Vector3.create(2.6, 0.06, 2.6) })
    MeshRenderer.setCylinder(e)
    const ring = engine.addEntity()
    Transform.create(ring, { position: Vector3.create(pos.x, ARENA_Y + 1.6, pos.z), scale: Vector3.create(0.35, 0.35, 0.35) })
    MeshRenderer.setSphere(ring)
    Tween.setMove(
      ring,
      Vector3.create(pos.x, ARENA_Y + 1.4, pos.z),
      Vector3.create(pos.x, ARENA_Y + 1.9, pos.z),
      1.2,
      EasingFunction.EF_EASESINE
    )
    TweenSequence.create(ring, { sequence: [], loop: TweenLoop.TL_YOYO })
    const pad: Pad = { e, ring, pos, active: true }
    paintPad(pad)
    pads.push(pad)
  }
}

function paintPad(p: Pad) {
  if (p.active) {
    glow(p.e, SPARK, 1.6)
    glow(p.ring, SPARK, 3)
  } else {
    glow(p.e, Color3.create(0.3, 0.05, 0.05), 0.6)
    glow(p.ring, Color3.create(0.3, 0.05, 0.05), 0.6)
  }
}

function setDisabledPad(index: number) {
  pads.forEach((p, i) => {
    const want = i !== index
    if (p.active !== want) {
      p.active = want
      paintPad(p)
    }
  })
}

function nearestActivePad(pos: Vector3): Vector3 {
  let best = pads[0].pos
  let bd = Infinity
  for (const p of pads) {
    if (!p.active) continue
    const d = Vector3.distance(p.pos, pos)
    if (d < bd) {
      bd = d
      best = p.pos
    }
  }
  return Vector3.create(best.x, ARENA_Y + 0.6, best.z)
}

// ---------------------------------------------------------------------------
// The boss: CORE//ZERO
// ---------------------------------------------------------------------------

let core: Entity
let shieldRoot: Entity
let shieldSegs: Entity[] = []
let eye: Entity
let nameplate: Entity
let shieldAngle = 0
let corePulse = 0
let coreFlash = 0
let shards: Entity[] = []

function buildBoss() {
  core = engine.addEntity()
  Transform.create(core, { position: CORE_POS, scale: Vector3.create(2.6, 2.6, 2.6) })
  MeshRenderer.setSphere(core)

  shieldRoot = engine.addEntity()
  Transform.create(shieldRoot, { position: CORE_POS })
  const step = 360 / SHIELD_SEGMENTS
  const width = 2 * SHIELD_RADIUS * Math.sin((step / 2) * DEG) * 1.04
  shieldSegs = []
  for (let i = SHIELD_GAP; i < SHIELD_SEGMENTS; i++) {
    const a = (i + 0.5) * step
    const seg = box(
      Vector3.create(Math.sin(a * DEG) * SHIELD_RADIUS, 0, Math.cos(a * DEG) * SHIELD_RADIUS),
      Vector3.create(width, 3.4, 0.3),
      shieldRoot,
      a
    )
    // Pointer-only collider: it blocks clicks so the eye can only be hit through the gap.
    MeshCollider.setBox(seg, ColliderLayer.CL_POINTER)
    shieldSegs.push(seg)
  }
  // The weak point sits in the gap, slightly outside the core surface.
  const gapCenter = (SHIELD_GAP * step) / 2
  eye = engine.addEntity()
  Transform.create(eye, {
    parent: shieldRoot,
    position: Vector3.create(Math.sin(gapCenter * DEG) * 1.55, 0, Math.cos(gapCenter * DEG) * 1.55),
    scale: Vector3.create(1.1, 1.1, 1.1)
  })
  MeshRenderer.setSphere(eye)
  MeshCollider.setSphere(eye, ColliderLayer.CL_POINTER)
  pointerEventsSystem.onPointerDown(
    {
      entity: eye,
      opts: { button: InputAction.IA_POINTER, hoverText: 'STRIKE THE CORE', maxDistance: STRIKE_MAX_DISTANCE }
    },
    () => strike()
  )

  nameplate = engine.addEntity()
  Transform.create(nameplate, { position: Vector3.create(CENTER_X, CORE_POS.y + 3.2, CENTER_Z) })
  TextShape.create(nameplate, {
    text: 'CORE//ZERO',
    fontSize: 4,
    textColor: Color4.create(0.8, 1, 1, 1),
    outlineWidth: 0.15,
    outlineColor: Color3.create(0, 0, 0)
  })
  Billboard.create(nameplate, { billboardMode: BillboardMode.BM_Y })

  paintBoss()
}

function paintBoss() {
  const c = PHASE_COLORS[game.phase]
  glow(core, c, 2.5 + coreFlash * 6)
  for (const s of shieldSegs) metal(s, Color4.create(0.12, 0.12, 0.16, 1), c, 0.9)
  glow(eye, game.sparkReady ? Color3.White() : Color3.create(c.r * 0.5, c.g * 0.5, c.b * 0.5), game.sparkReady ? 5 : 1.2)
  glow(pedestalHalo, c, 1.5)
}

function destroyBoss() {
  pointerEventsSystem.removeOnPointerDown(eye)
  engine.removeEntityWithChildren(shieldRoot)
  engine.removeEntity(core)
  engine.removeEntity(nameplate)
  for (const s of shards) engine.removeEntity(s)
  shards = []
}

function explodeBoss() {
  Tween.setScale(core, Vector3.create(2.6, 2.6, 2.6), Vector3.create(0.01, 0.01, 0.01), 1.8, EasingFunction.EF_EASEINBACK)
  for (const s of shieldSegs) {
    const p = Transform.get(s).position
    Tween.setMove(s, p, Vector3.create(p.x * 3.5, p.y + 5 + Math.random() * 5, p.z * 3.5), 2.2, EasingFunction.EF_EASEOUTQUAD)
  }
  for (let k = 0; k < 26; k++) {
    const d = Vector3.normalize(Vector3.create(Math.random() - 0.5, Math.random() * 0.8 - 0.2, Math.random() - 0.5))
    const s = box(CORE_POS, Vector3.create(0.35, 0.35, 0.35))
    glow(s, k % 2 ? PHASE_COLORS[3] : Color3.White(), 4)
    Tween.setMove(s, CORE_POS, Vector3.add(CORE_POS, Vector3.scale(d, 6 + Math.random() * 5)), 2.5, EasingFunction.EF_EASEOUTEXPO)
    shards.push(s)
  }
  TextShape.getMutable(nameplate).text = 'CORE//ZERO\nOFFLINE'
}

// ---------------------------------------------------------------------------
// Attacks: shockwaves, lasers, floor collapse
// ---------------------------------------------------------------------------

type Wave = { root: Entity; r: number; speed: number; hit: boolean }
let waves: Wave[] = []
const WAVE_SEGMENTS = 36

function spawnWave(speed: number) {
  const root = engine.addEntity()
  Transform.create(root, { position: Vector3.create(CENTER_X, ARENA_Y + 0.25, CENTER_Z), scale: Vector3.create(1, 1, 1) })
  const step = 360 / WAVE_SEGMENTS
  const len = 2 * Math.sin((step / 2) * DEG) * 1.08
  for (let i = 0; i < WAVE_SEGMENTS; i++) {
    const a = i * step
    const seg = box(Vector3.create(Math.sin(a * DEG), 0, Math.cos(a * DEG)), Vector3.create(len, 0.5, 0.05), root, a)
    glow(seg, PHASE_COLORS[game.phase], 3, 0.85)
  }
  waves.push({ root, r: PEDESTAL_RADIUS, speed, hit: false })
  sfx('shockwave')
}

type Laser = { root: Entity; beam: Entity; angle: number; t: number; firing: boolean; offset: number }
let lasers: Laser[] = []
const LASER_TRACK = 0.7 // seconds the aim follows the player
const LASER_LOCK = 0.65 // seconds locked before firing
const LASER_FIRE = 0.5
const LASER_START = PEDESTAL_RADIUS

function spawnLaser(offset: number) {
  const p = playerPos()
  const angle = p ? Math.atan2(p.x - CENTER_X, p.z - CENTER_Z) / DEG + offset : offset
  const root = engine.addEntity()
  Transform.create(root, {
    position: Vector3.create(CENTER_X, ARENA_Y + 1.1, CENTER_Z),
    rotation: Quaternion.fromEulerDegrees(0, angle, 0)
  })
  const len = ARENA_RADIUS + 2 - LASER_START
  const beam = box(Vector3.create(0, 0, LASER_START + len / 2), Vector3.create(0.06, 0.06, len), root)
  glow(beam, DANGER, 3, 0.7)
  lasers.push({ root, beam, angle, t: 0, firing: false, offset })
}

function collapseSomeTiles(count: number) {
  const intact = tiles.filter((t) => !t.safe && t.state === 'ok')
  const collapsible = tiles.filter((t) => !t.safe).length
  const gone = tiles.filter((t) => !t.safe && t.state !== 'ok').length
  if (gone > collapsible * 0.5) return
  const p = playerPos()
  for (let n = 0; n < count && intact.length > 0; n++) {
    let pool = intact
    if (p && Math.random() < 0.5) {
      const near = intact.filter((t) => Math.hypot(t.x - p.x, t.z - p.z) < 6)
      if (near.length) pool = near
    }
    const t = pool[Math.floor(Math.random() * pool.length)]
    intact.splice(intact.indexOf(t), 1)
    t.state = 'warn'
    t.t = 0
    tileMaterial(t)
  }
  sfx('crack')
}

function clearAttacks() {
  for (const w of waves) engine.removeEntityWithChildren(w.root)
  for (const l of lasers) engine.removeEntityWithChildren(l.root)
  waves = []
  lasers = []
}

// ---------------------------------------------------------------------------
// Player-side rules
// ---------------------------------------------------------------------------

function hurt(amount = 1, ignoreInvuln = false) {
  if (game.mode !== 'fight' && game.mode !== 'transition') return
  if (game.invuln > 0 && !ignoreInvuln) return
  game.playerHp = Math.max(0, game.playerHp - amount)
  game.invuln = INVULN_SECONDS
  game.hurtFlash = 0.45
  sfx('hurt')
  if (game.playerHp <= 0) {
    game.mode = 'defeat'
    clearAttacks()
    sfx('defeat')
  }
}

function strike() {
  if (game.mode !== 'fight') {
    if (game.mode === 'transition') showHint('The core is shifting. Wait for it.')
    return
  }
  if (!game.sparkReady) {
    showHint('No spark! Stand on a glowing pad to charge, then strike.')
    return
  }
  game.sparkReady = false
  game.spark = 0
  game.bossHp -= 1
  game.hitFlash = 0.35
  coreFlash = 1
  sfx('hit')
  if (game.bossHp <= 0) {
    game.mode = 'victory'
    clearAttacks()
    restoreTiles()
    explodeBoss()
    sfx('victory')
    if (game.bestTime === 0 || game.elapsed < game.bestTime) game.bestTime = game.elapsed
    return
  }
  if (game.bossHp % HITS_PER_PHASE === 0) {
    enterPhase((game.phase + 1) as 1 | 2 | 3)
  } else {
    showHint(`Direct hit! ${game.bossHp % HITS_PER_PHASE} more to break this phase.`)
  }
}

const PHASE_TITLES: Record<1 | 2 | 3, string> = {
  1: 'PHASE 1  //  CONTAINMENT BREACH',
  2: 'PHASE 2  //  OVERCLOCK',
  3: 'PHASE 3  //  MELTDOWN'
}
const PHASE_TIPS: Record<1 | 2 | 3, string> = {
  1: 'JUMP over the shockwave rings.',
  2: 'Red line = laser lock. Sidestep before it fires. One pad is offline.',
  3: 'The floor is failing. Red tiles drop. Stay on your feet.'
}

let transitionLeft = 0
let waveTimer = 0
let laserTimer = 0
let collapseTimer = 0
let padTimer = 0
let padIndex = 0

function enterPhase(phase: 1 | 2 | 3) {
  game.phase = phase
  game.mode = 'transition'
  transitionLeft = 3
  clearAttacks()
  waveTimer = 1.5
  laserTimer = 2.5
  collapseTimer = 1
  padTimer = 0
  padIndex = 1
  setDisabledPad(phase === 2 ? padIndex : -1)
  showBanner(PHASE_TITLES[phase], 3)
  showHint(PHASE_TIPS[phase], 6)
  sfx('phase')
  paintBoss()
}

// ---------------------------------------------------------------------------
// Public flow controls (used by the UI)
// ---------------------------------------------------------------------------

export function startFight() {
  game.elapsed = 0
  game.retries = 0
  resetTo(1)
}

export function retryPhase() {
  game.retries += 1
  resetTo(game.phase)
}

export function playAgain() {
  destroyBoss()
  buildBoss()
  startFight()
}

function resetTo(phase: 1 | 2 | 3) {
  clearAttacks()
  restoreTiles()
  game.bossHp = (4 - phase) * HITS_PER_PHASE
  game.playerHp = PLAYER_MAX_HP
  game.spark = 0
  game.sparkReady = false
  game.invuln = 0
  teleport(SPAWN)
  enterPhase(phase)
}

// ---------------------------------------------------------------------------
// Systems
// ---------------------------------------------------------------------------

function bossSystem(dt: number) {
  corePulse += dt
  if (game.mode !== 'victory') {
    const tune = PHASES[game.phase]
    shieldAngle = (shieldAngle + tune.shieldSpeed * dt) % 360
    Transform.getMutable(shieldRoot).rotation = Quaternion.fromEulerDegrees(0, shieldAngle, 0)
    const s = 2.6 + Math.sin(corePulse * (2 + game.phase)) * 0.12
    Transform.getMutable(core).scale = Vector3.create(s, s, s)
  }
  if (coreFlash > 0) {
    coreFlash = Math.max(0, coreFlash - dt * 3)
    paintBoss()
  }
}

let fallCooldown = 0
let lastSparkReady = false
function padSystem(dt: number) {
  if (game.mode !== 'fight' && game.mode !== 'transition') return
  const p = playerPos()
  if (!p) return
  const onPad = pads.some(
    (pad) => pad.active && Math.hypot(pad.pos.x - p.x, pad.pos.z - p.z) < PAD_TRIGGER_RADIUS && p.y - ARENA_Y < 1.6
  )
  if (!game.sparkReady) {
    if (onPad) game.spark = Math.min(1, game.spark + dt / PAD_CHARGE_SECONDS)
    else game.spark = Math.max(0, game.spark - dt * 0.25)
    if (game.spark >= 1) {
      game.sparkReady = true
      sfx('spark_ready')
      showHint('SPARK READY! Click the core through the gap in its shield.', 4)
    }
  }
  if (lastSparkReady !== game.sparkReady) {
    lastSparkReady = game.sparkReady
    paintBoss()
  }
}

function attackSystem(dt: number) {
  if (game.mode === 'transition') {
    transitionLeft -= dt
    if (transitionLeft <= 0) game.mode = 'fight'
  }
  if (game.mode !== 'fight') return
  const tune = PHASES[game.phase]

  waveTimer -= dt
  if (waveTimer <= 0) {
    spawnWave(tune.waveSpeed)
    waveTimer = tune.waveEvery
  }
  if (tune.laserEvery > 0) {
    laserTimer -= dt
    if (laserTimer <= 0) {
      spawnLaser(0)
      if (tune.laserBeams > 1) spawnLaser(Math.random() < 0.5 ? 55 : -55)
      sfx('laser_charge')
      laserTimer = tune.laserEvery
    }
  }
  if (tune.collapseEvery > 0) {
    collapseTimer -= dt
    if (collapseTimer <= 0) {
      collapseSomeTiles(3)
      collapseTimer = tune.collapseEvery
    }
  }
  if (game.phase === 2) {
    padTimer += dt
    if (padTimer > 12) {
      padTimer = 0
      padIndex = (padIndex + 1) % pads.length
      setDisabledPad(padIndex)
      showHint('A spark pad went offline. Find another.')
    }
  }
}

function hazardSystem(dt: number) {
  const p = playerPos()
  const dx = p ? p.x - CENTER_X : 0
  const dz = p ? p.z - CENTER_Z : 0
  const dist = Math.hypot(dx, dz)
  const height = p ? p.y - ARENA_Y : 0

  // Shockwaves
  for (const w of waves) {
    w.r += w.speed * dt
    Transform.getMutable(w.root).scale = Vector3.create(w.r, 1, w.r)
    if (p && !w.hit && Math.abs(dist - w.r) < 0.55 && height < 0.45 && height > -1) {
      w.hit = true
      hurt()
    }
  }
  const dead = waves.filter((w) => w.r > ARENA_RADIUS + 1.5)
  for (const w of dead) engine.removeEntityWithChildren(w.root)
  waves = waves.filter((w) => w.r <= ARENA_RADIUS + 1.5)

  // Lasers
  for (const l of lasers) {
    l.t += dt
    if (l.t < LASER_TRACK && p) {
      l.angle = Math.atan2(dx, dz) / DEG + l.offset
      Transform.getMutable(l.root).rotation = Quaternion.fromEulerDegrees(0, l.angle, 0)
    }
    if (!l.firing && l.t >= LASER_TRACK + LASER_LOCK) {
      l.firing = true
      const bt = Transform.getMutable(l.beam)
      bt.scale = Vector3.create(1.4, 1.4, bt.scale.z)
      glow(l.beam, Color3.create(1, 0.35, 0.25), 6, 0.9)
      sfx('laser_fire')
    }
    if (l.firing && p) {
      const sx = Math.sin(l.angle * DEG)
      const cz = Math.cos(l.angle * DEG)
      const along = dx * sx + dz * cz
      const perp = Math.abs(dx * cz - dz * sx)
      if (along > LASER_START - 0.5 && perp < 1.05 && height < 2.3) hurt()
    }
  }
  const spent = lasers.filter((l) => l.t > LASER_TRACK + LASER_LOCK + LASER_FIRE)
  for (const l of spent) engine.removeEntityWithChildren(l.root)
  lasers = lasers.filter((l) => l.t <= LASER_TRACK + LASER_LOCK + LASER_FIRE)

  // Collapsing tiles
  for (const t of tiles) {
    if (t.state !== 'warn') continue
    t.t += dt
    if (t.t > 1.4) {
      t.state = 'gone'
      MeshCollider.deleteFrom(t.e)
      const from = Transform.get(t.e).position
      Tween.setMove(t.e, from, Vector3.create(from.x, from.y - 12, from.z), 1.6, EasingFunction.EF_EASEINQUAD)
    }
  }

  // Falling into the void
  if (fallCooldown > 0) fallCooldown -= dt
  if (p && p.y < ARENA_Y - 2.5 && fallCooldown <= 0) {
    fallCooldown = 1.5
    if (game.mode === 'fight' || game.mode === 'transition') {
      hurt(1, true)
      showHint('The void bites. Back to a pad.')
    }
    if (game.mode !== 'defeat') teleport(nearestActivePad(p))
    else teleport(SPAWN)
  }
}

function menuKeySystem() {
  if (!inputSystem.isTriggered(InputAction.IA_PRIMARY, PointerEventType.PET_DOWN)) return
  if (game.mode === 'intro') startFight()
  else if (game.mode === 'defeat') retryPhase()
  else if (game.mode === 'victory') playAgain()
}

function clockSystem(dt: number) {
  if (game.mode === 'fight' || game.mode === 'transition') game.elapsed += dt
  if (game.invuln > 0) game.invuln -= dt
  if (game.hurtFlash > 0) game.hurtFlash -= dt
  if (game.hitFlash > 0) game.hitFlash -= dt
  if (game.bannerTime > 0) game.bannerTime -= dt
  if (game.hintTime > 0) game.hintTime -= dt
}

export function setupGame() {
  buildArena()
  buildPads()
  buildBoss()
  engine.addSystem(clockSystem)
  engine.addSystem(bossSystem)
  engine.addSystem(padSystem)
  engine.addSystem(attackSystem)
  engine.addSystem(hazardSystem)
  engine.addSystem(menuKeySystem)
  game.bossHp = BOSS_MAX_HP
}
