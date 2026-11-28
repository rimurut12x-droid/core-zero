import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { Button, Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { BOSS_MAX_HP, PLAYER_MAX_HP } from './config'
import { playAgain, retryPhase, startFight } from './game'
import { formatTime, game } from './state'

export function setupUi() {
  ReactEcsRenderer.setUiRenderer(Root)
}

const PANEL = Color4.create(0.03, 0.04, 0.07, 0.88)
const CYAN = Color4.create(0.3, 0.95, 1, 1)
const AMBER = Color4.create(1, 0.75, 0.2, 1)
const MAGENTA = Color4.create(1, 0.3, 0.65, 1)
const WHITE = Color4.White()
const DIM = Color4.create(0.7, 0.75, 0.85, 1)
const RED = Color4.create(1, 0.2, 0.2, 1)

function phaseColor() {
  return game.phase === 1 ? CYAN : game.phase === 2 ? AMBER : MAGENTA
}

const Root = () => (
  <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'absolute' }}>
    {game.hurtFlash > 0 && (
      <UiEntity
        uiTransform={{ width: '100%', height: '100%', positionType: 'absolute' }}
        uiBackground={{ color: Color4.create(1, 0, 0, Math.min(0.35, game.hurtFlash)) }}
      />
    )}
    {(game.mode === 'fight' || game.mode === 'transition') && <Hud />}
    {game.mode === 'intro' && <Intro />}
    {game.mode === 'defeat' && <Defeat />}
    {game.mode === 'victory' && <Victory />}
    {game.bannerTime > 0 && (game.mode === 'fight' || game.mode === 'transition') && (
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { top: '30%' }, width: '100%', height: 80, justifyContent: 'center' }}
      >
        <Label value={game.banner} fontSize={34} color={phaseColor()} />
      </UiEntity>
    )}
  </UiEntity>
)

function Bar(props: { value: number; max: number; color: Color4; width: number; height: number }) {
  const pct = Math.max(0, Math.min(1, props.value / props.max))
  return (
    <UiEntity
      uiTransform={{ width: props.width, height: props.height, padding: 3 }}
      uiBackground={{ color: Color4.create(0, 0, 0, 0.7) }}
    >
      <UiEntity uiTransform={{ width: `${pct * 100}%`, height: '100%' }} uiBackground={{ color: props.color }} />
    </UiEntity>
  )
}

const Hud = () => (
  <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', flexDirection: 'column', alignItems: 'center' }}>
    <UiEntity
      uiTransform={{ margin: { top: 16 }, width: 640, height: 74, flexDirection: 'column', alignItems: 'center', padding: 6 }}
      uiBackground={{ color: PANEL }}
    >
      <UiEntity uiTransform={{ width: '100%', height: 26, justifyContent: 'space-between', flexDirection: 'row' }}>
        <Label value={`CORE//ZERO   PHASE ${game.phase}/3`} fontSize={16} color={phaseColor()} />
        <Label value={formatTime(game.elapsed)} fontSize={16} color={WHITE} />
      </UiEntity>
      <Bar value={game.bossHp} max={BOSS_MAX_HP} color={phaseColor()} width={620} height={26} />
    </UiEntity>

    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { bottom: 110, left: '50%' }, margin: { left: -170 }, width: 340, height: 84, flexDirection: 'column', alignItems: 'center', padding: 6 }}
      uiBackground={{ color: PANEL }}
    >
      <Label value={`HULL  ${'■ '.repeat(game.playerHp)}${'□ '.repeat(PLAYER_MAX_HP - game.playerHp)}`} fontSize={18} color={game.playerHp <= 2 ? RED : WHITE} />
      <Label
        value={game.sparkReady ? 'SPARK READY: CLICK THE CORE' : 'SPARK: stand on a glowing pad'}
        fontSize={13}
        color={game.sparkReady ? Color4.create(1, 0.95, 0.4, 1) : DIM}
      />
      <Bar value={game.sparkReady ? 1 : game.spark} max={1} color={Color4.create(1, 0.92, 0.35, 1)} width={300} height={14} />
    </UiEntity>

    {game.hintTime > 0 && (
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { bottom: 205 }, width: '100%', height: 36, justifyContent: 'center' }}
      >
        <Label value={game.hint} fontSize={17} color={WHITE} />
      </UiEntity>
    )}
  </UiEntity>
)

function Panel(props: { children?: ReactEcs.JSX.Element[] | ReactEcs.JSX.Element; height: number }) {
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', justifyContent: 'center', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: 560, height: props.height, flexDirection: 'column', alignItems: 'center', padding: 18 }}
        uiBackground={{ color: PANEL }}
      >
        {props.children}
      </UiEntity>
    </UiEntity>
  )
}

const Intro = () => (
  <Panel height={460}>
    <Label value="GAME OVER // FINAL BOSS" fontSize={14} color={DIM} />
    <Label value="CORE//ZERO" fontSize={44} color={CYAN} uiTransform={{ height: 60 }} />
    <Label
      value={'The reactor woke up and locked the station.\nYou are the last engineer on the ring. Shut it down.'}
      fontSize={15}
      color={WHITE}
      uiTransform={{ height: 50 }}
    />
    <UiEntity uiTransform={{ height: 12 }} />
    <Label value="1. Stand on a glowing PAD to charge a SPARK." fontSize={15} color={AMBER} />
    <Label value="2. CLICK the core's eye through the GAP in its shield." fontSize={15} color={AMBER} />
    <Label value="3. JUMP rings. SIDESTEP red laser locks. Mind the floor." fontSize={15} color={AMBER} />
    <Label value="9 hits wins. 5 hull points. Falling costs 1." fontSize={15} color={DIM} />
    <UiEntity uiTransform={{ height: 10 }} />
    <Label value="WASD move  |  SPACE jump  |  Mouse click strike" fontSize={13} color={DIM} />
    <UiEntity uiTransform={{ height: 14 }} />
    <Button value="START THE FIGHT" variant="primary" fontSize={20} uiTransform={{ width: 260, height: 52 }} onMouseDown={() => startFight()} />
    <Label value="or press E" fontSize={13} color={DIM} />
  </Panel>
)

const Defeat = () => (
  <Panel height={300}>
    <Label value="SYSTEM FAILURE" fontSize={40} color={RED} uiTransform={{ height: 60 }} />
    <Label value={`The core held. You reached phase ${game.phase}.`} fontSize={16} color={WHITE} />
    <Label value={`Clock keeps running: ${formatTime(game.elapsed)}`} fontSize={14} color={DIM} />
    <UiEntity uiTransform={{ height: 20 }} />
    <Button value={`RETRY PHASE ${game.phase}`} variant="primary" fontSize={20} uiTransform={{ width: 260, height: 52 }} onMouseDown={() => retryPhase()} />
    <Label value="or press E" fontSize={13} color={DIM} />
  </Panel>
)

const Victory = () => (
  <Panel height={350}>
    <Label value="CORE//ZERO OFFLINE" fontSize={38} color={CYAN} uiTransform={{ height: 60 }} />
    <Label value="The station is dark and quiet. You made it." fontSize={16} color={WHITE} />
    <UiEntity uiTransform={{ height: 10 }} />
    <Label value={`Clear time  ${formatTime(game.elapsed)}`} fontSize={24} color={AMBER} />
    <Label value={`Retries ${game.retries}   |   Best ${formatTime(game.bestTime)}`} fontSize={14} color={DIM} />
    <UiEntity uiTransform={{ height: 20 }} />
    <Button value="FIGHT AGAIN" variant="primary" fontSize={20} uiTransform={{ width: 260, height: 52 }} onMouseDown={() => playAgain()} />
    <Label value="or press E" fontSize={13} color={DIM} />
  </Panel>
)
