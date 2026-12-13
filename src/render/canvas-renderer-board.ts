import {
  drawAlienStarPlayfield,
  drawAlienStarInserts,
} from './alien-star-playfield-art';
import {
  drawJustOneMorePlayfield,
  drawJustOneMoreInserts,
} from './just-one-more-playfield-art';
import {
  drawSwitchyardPlayfield,
  drawSwitchyardInserts,
} from './switchyard-playfield-art';
import { drawDoubleCrossedInserts } from './double-crossed-inserts';
import {
  drawStarlightPlayfield,
  drawStarlightInserts,
} from './starlight-playfield-art';
import {
  getSlingshotRubberRadius,
  getSlingshotVertices,
} from '../game/slingshot-geometry';
import { drawAndromedaPlayfield } from './andromeda-playfield-art';
import { drawHarlemPlayfield } from './harlem-playfield-art';
import { getSurfaceMaterial } from '../game/materials';
import {
  getPlungerGuideBottomY,
  getPlungerGuideSegments,
  getPlungerReturnGate,
  getPlungerGuideTopY,
  getPlungerLaneHalfWidth,
} from '../game/plunger-geometry';
import type { GameState } from '../game/game-state';
export {
  drawBall,
  drawBallState,
  type BallAppearance,
} from './canvas-renderer-ball';
import { getBoardTheme } from './board-themes';
import type {
  BoardDefinition,
  FlipperDefinition,
} from '../types/board-definition';
import {
  drawGuidePath,
  drawOrientedPlate,
  getRenderedFlipperAngle,
  getRenderedSlingshotAngle,
  traceFlipperPath,
  traceSlingshotPath,
  UI_FONT_FAMILY,
} from './canvas-renderer-shared';
import {
  getFlipperBaseRadius,
  getFlipperTipRadius,
} from '../game/flipper-geometry';

export const drawBoard = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  drawStaticBoardBase(context, board, {
    showBumperScores: Boolean(state),
  });
  drawDynamicBoard(context, board, state);
  drawStaticBoardOverlay(context, board);
};

export const drawStaticBoardBase = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  options: {
    showBumperScores?: boolean;
  } = {},
): void => {
  drawBackground(context, board);
  drawGuides(context, board, 'playfield');
  drawPlungerLane(context, board);
  drawPosts(context, board);
  drawBumpers(
    context,
    board,
    board.themeId !== 'starlight' && (options.showBumperScores ?? false),
  );
};

export const drawDynamicBoard = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  if (board.themeId === 'alien-star')
    drawAlienStarInserts(context, board, state);
  if (board.themeId === 'just-one-more')
    drawJustOneMoreInserts(context, board, state);
  if (board.themeId === 'switchyard')
    drawSwitchyardInserts(context, board, state);
  if (board.themeId === 'starlight')
    drawStarlightInserts(context, board, state);
  if (board.themeId === 'double-crossed')
    drawDoubleCrossedInserts(context, board, state);
  drawPlungerBody(context, board, state);
  const gate = getPlungerReturnGate(board);
  if (gate) {
    context.save();
    context.strokeStyle = getBoardTheme(board.themeId).plungerGuidePrimary;
    context.lineWidth = gate.thickness;
    context.beginPath();
    context.moveTo(gate.start.x, gate.start.y);
    // Open leaf points up the lane; the closed leaf spans the exit.
    context.lineTo(
      state?.launcherExited
        ? gate.end.x
        : gate.start.x + gate.end.y - gate.start.y,
      state?.launcherExited
        ? gate.end.y
        : gate.start.y - (gate.end.x - gate.start.x),
    );
    context.stroke();
    context.restore();
  }
  drawStandupTargets(context, board, state);
  drawDropTargets(context, board, state);
  drawSlingshots(context, board, state);
  drawSaucers(context, board, state);
  drawSpinners(context, board, state);
  if (
    board.themeId !== 'switchyard' &&
    board.themeId !== 'just-one-more' &&
    board.themeId !== 'alien-star'
  )
    drawRollovers(context, board, state);

  for (const [index, flipper] of board.flippers.entries()) {
    drawFlipper(
      context,
      board,
      flipper,
      state
        ? getRenderedFlipperAngle(state, flipper, index)
        : flipper.restingAngle,
    );
  }
};

export const drawStaticBoardOverlay = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
): void => {
  drawGuides(context, board, 'raised');
};

const drawBackground = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
): void => {
  const theme = getBoardTheme(board.themeId);
  if (board.themeId === 'alien-star') {
    drawAlienStarPlayfield(context, board);
    return;
  }
  if (board.themeId === 'just-one-more') {
    drawJustOneMorePlayfield(context, board);
    return;
  }
  if (board.themeId === 'switchyard') {
    drawSwitchyardPlayfield(context, board);
    return;
  }
  if (board.themeId === 'starlight') {
    drawStarlightPlayfield(context, board);
    return;
  }
  if (board.themeId === 'andromeda') {
    drawAndromedaPlayfield(context, board.width, board.height);
    return;
  }
  if (board.themeId === 'harlem') {
    drawHarlemPlayfield(context, board.width, board.height);
    return;
  }
  const gradient = context.createLinearGradient(0, 0, 0, board.height);
  gradient.addColorStop(0, theme.backgroundTop);
  gradient.addColorStop(0.38, theme.backgroundMid);
  gradient.addColorStop(1, theme.backgroundBottom);

  context.fillStyle = gradient;
  context.fillRect(0, 0, board.width, board.height);

  context.fillStyle = theme.glowPrimary;
  context.beginPath();
  context.arc(180, 220, 180, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = theme.glowSecondary;
  context.beginPath();
  context.arc(720, 1180, 260, 0, Math.PI * 2);
  context.fill();
};

const drawGuides = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  plane: 'playfield' | 'raised',
): void => {
  const theme = getBoardTheme(board.themeId);
  for (const guide of board.guides) {
    if ((guide.plane ?? 'playfield') !== plane) {
      continue;
    }

    const material = getSurfaceMaterial(guide.material, board.surfaceMaterials);

    context.save();
    if (plane === 'raised') {
      context.shadowColor = 'rgba(12, 18, 28, 0.24)';
      context.shadowBlur = 10;
      context.shadowOffsetY = -2;
    }

    context.strokeStyle =
      material.name === 'rubberPost'
        ? theme.guideRubberPrimary
        : theme.guideMetalPrimary;
    context.lineWidth = guide.thickness;
    context.lineCap = 'round';
    drawGuidePath(context, guide);
    context.stroke();
    context.restore();

    context.strokeStyle =
      material.name === 'rubberPost'
        ? theme.guideRubberSecondary
        : theme.guideMetalSecondary;
    if (plane === 'raised') {
      context.save();
    }
    context.lineWidth = Math.max(guide.thickness - 8, 4);
    drawGuidePath(context, guide);
    context.stroke();
    if (plane === 'raised') {
      context.restore();
    }
  }
};

const drawBumpers = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  showScoreText = false,
): void => {
  const theme = getBoardTheme(board.themeId);

  board.bumpers.forEach((bumper, index) => {
    context.fillStyle =
      theme.bumperColors[index % theme.bumperColors.length] ??
      theme.bumperColors[0];
    context.beginPath();
    context.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2);
    context.fill();

    context.lineWidth = 8;
    context.strokeStyle = theme.bumperRing;
    context.stroke();

    context.fillStyle = theme.bumperCap;
    context.beginPath();
    context.arc(bumper.x, bumper.y, bumper.radius * 0.45, 0, Math.PI * 2);
    context.fill();

    if (showScoreText) {
      context.font = `600 20px ${UI_FONT_FAMILY}`;
      context.textAlign = 'center';
      context.fillStyle = theme.bumperText;
      context.fillText(String(bumper.score), bumper.x, bumper.y + 8);
    } else if (board.themeId !== 'starlight') {
      context.fillStyle = theme.bumperText;
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.radius * 0.18, 0, Math.PI * 2);
      context.fill();
    }
  });

  context.textAlign = 'start';
};

const drawPosts = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
): void => {
  const theme = getBoardTheme(board.themeId);
  board.posts.forEach((post) => {
    const material = getSurfaceMaterial(post.material, board.surfaceMaterials);

    context.save();
    context.fillStyle =
      material.name === 'metalGuide'
        ? theme.postMetalFill
        : theme.postRubberFill;
    context.beginPath();
    context.arc(post.x, post.y, post.radius, 0, Math.PI * 2);
    context.fill();
    context.lineWidth = 5;
    context.strokeStyle =
      material.name === 'metalGuide'
        ? theme.postMetalRing
        : theme.postRubberRing;
    context.stroke();
    context.fillStyle =
      material.name === 'metalGuide'
        ? theme.postMetalCore
        : theme.postRubberCore;
    context.beginPath();
    context.arc(
      post.x,
      post.y,
      Math.max(post.radius * 0.26, 4),
      0,
      Math.PI * 2,
    );
    context.fill();
    context.restore();
  });
};

const drawPlungerLane = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
): void => {
  const theme = getBoardTheme(board.themeId);
  const laneWidth = getPlungerLaneHalfWidth(board.plunger) * 2;
  const laneTop = getPlungerGuideTopY(board);
  const laneBottom = getPlungerGuideBottomY(board);
  const laneHeight = laneBottom - laneTop;
  const guideSegments = getPlungerGuideSegments(board);

  context.save();
  context.fillStyle = theme.plungerLaneFill;
  context.strokeStyle = theme.plungerLaneStroke;
  context.lineWidth = 3;
  context.beginPath();
  context.rect(board.plunger.x - laneWidth / 2, laneTop, laneWidth, laneHeight);
  context.fill();
  context.stroke();

  context.strokeStyle = theme.plungerGuidePrimary;
  context.lineWidth = guideSegments[0].thickness;
  context.lineCap = 'round';
  for (const guide of guideSegments) {
    context.beginPath();
    context.moveTo(guide.start.x, guide.start.y);
    context.lineTo(guide.end.x, guide.end.y);
    context.stroke();
  }

  context.strokeStyle = theme.plungerGuideSecondary;
  context.lineWidth = Math.max(guideSegments[0].thickness - 4, 4);
  for (const guide of guideSegments) {
    context.beginPath();
    context.moveTo(guide.start.x, guide.start.y);
    context.lineTo(guide.end.x, guide.end.y);
    context.stroke();
  }

  context.restore();
};

const drawPlungerBody = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  const theme = getBoardTheme(board.themeId);
  const pullback = state?.plunger.pullback ?? 0;

  context.save();
  drawOrientedPlate(
    context,
    {
      x: board.plunger.x,
      y: board.plunger.y + pullback,
    },
    board.plunger.thickness,
    board.plunger.length,
    Math.PI / 2,
    theme.plungerBodyFill,
    theme.plungerBodyStroke,
  );

  context.fillStyle = theme.plungerKnob;
  context.beginPath();
  context.arc(
    board.plunger.x,
    board.plunger.y -
      board.plunger.length / 2 -
      board.plunger.thickness / 2 +
      pullback,
    board.plunger.thickness * 0.32,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.restore();
};

const drawStandupTargets = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  const theme = getBoardTheme(board.themeId);
  board.standupTargets.forEach((target, index) => {
    const lit = Boolean(
      state && state.standupTargets[index]?.cooldownSeconds > 0,
    );
    drawOrientedPlate(
      context,
      target,
      target.width,
      target.height,
      target.angle,
      lit ? theme.standupLitFill : theme.standupFill,
      theme.targetStroke,
    );
  });
};

const drawDropTargets = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  const theme = getBoardTheme(board.themeId);
  board.dropTargets.forEach((target, index) => {
    const isDown = Boolean(state?.dropTargets[index]?.isDown);
    const yOffset = isDown ? target.height * 0.6 : 0;

    drawOrientedPlate(
      context,
      { x: target.x, y: target.y + yOffset },
      target.width,
      target.height,
      target.angle,
      isDown ? theme.dropDownFill : theme.dropUpFill,
      theme.dropStroke,
    );
  });
};

const drawSaucers = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  const theme = getBoardTheme(board.themeId);
  board.saucers.forEach((saucer, index) => {
    const occupied = Boolean(state?.saucers[index]?.occupied);

    context.save();
    context.fillStyle = occupied ? theme.saucerOccupiedFill : theme.saucerFill;
    context.beginPath();
    context.arc(saucer.x, saucer.y, saucer.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = occupied ? theme.saucerCoreOccupied : theme.saucerCore;
    context.beginPath();
    context.arc(saucer.x, saucer.y, saucer.radius * 0.62, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = theme.saucerRing;
    context.lineWidth = 5;
    context.stroke();
    context.restore();
  });
};

const drawSlingshots = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  const theme = getBoardTheme(board.themeId);

  board.slingshots.forEach((slingshot, index) => {
    const compression = state?.slingshots[index]?.compression ?? 0;
    const bodyDepth = slingshot.height;
    const renderAngle = getRenderedSlingshotAngle(board, slingshot);
    const postRadius = getSlingshotRubberRadius(slingshot);

    context.save();
    context.translate(slingshot.x, slingshot.y);
    context.rotate(renderAngle);
    traceSlingshotPath(
      context,
      slingshot.width,
      bodyDepth,
      slingshot.backOutline,
    );
    context.fillStyle = theme.guideMetalPrimary;
    context.fill();

    context.lineWidth = slingshot.backOutline ? 2 : postRadius * 2;
    context.lineJoin = 'round';
    context.strokeStyle = theme.guideRubberPrimary;
    context.stroke();

    const vertices = getSlingshotVertices(
      slingshot.width,
      slingshot.height,
      slingshot.backOutline,
    );
    for (const edge of slingshot.rubberEdges ?? []) {
      const start = vertices[edge],
        end = vertices[(edge + 1) % vertices.length];
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(end.x, end.y);
      context.lineWidth = postRadius * 2;
      context.lineCap = 'round';
      context.strokeStyle = theme.guideRubberPrimary;
      context.stroke();
    }
    context.beginPath();
    context.moveTo(-slingshot.width / 2, 0);
    context.lineTo(slingshot.width / 2, 0);
    context.lineWidth = postRadius * 2;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = theme.guideRubberPrimary;
    context.stroke();

    context.beginPath();
    context.moveTo(-slingshot.width / 2 + 2, 0);
    context.lineTo(slingshot.width / 2 - 2, 0);
    context.lineWidth = Math.max(3, slingshot.height * 0.14);
    context.strokeStyle =
      compression > 0 ? theme.guideMetalPrimary : theme.guideRubberSecondary;
    context.stroke();

    context.fillStyle = theme.postRubberFill;
    context.strokeStyle = theme.postRubberRing;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(-slingshot.width / 2, 0, postRadius, 0, Math.PI * 2);
    context.arc(slingshot.width / 2, 0, postRadius, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.fillStyle = theme.postRubberCore;
    context.beginPath();
    context.arc(-slingshot.width / 2, 0, postRadius * 0.42, 0, Math.PI * 2);
    context.arc(slingshot.width / 2, 0, postRadius * 0.42, 0, Math.PI * 2);
    context.fill();

    context.beginPath();
    context.moveTo(-slingshot.width * 0.28, bodyDepth * 0.56);
    context.lineTo(0, bodyDepth * 0.86);
    context.lineTo(slingshot.width * 0.28, bodyDepth * 0.56);
    context.lineWidth = 3;
    context.strokeStyle = theme.guideMetalSecondary;
    context.stroke();
    context.restore();
  });
};

const drawSpinners = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  const theme = getBoardTheme(board.themeId);
  board.spinners.forEach((spinner, index) => {
    const phase = state?.spinners[index]?.angle ?? 0;
    const face = Math.cos(phase);

    drawOrientedPlate(
      context,
      spinner,
      spinner.length,
      Math.max(2, spinner.thickness * Math.abs(face)),
      spinner.angle,
      face >= 0 ? theme.spinnerFill : theme.spinnerStroke,
      theme.spinnerStroke,
    );

    context.save();
    context.fillStyle = theme.spinnerCap;
    context.beginPath();
    context.arc(spinner.x, spinner.y, spinner.thickness * 0.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  });
};

const drawRollovers = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state?: GameState,
): void => {
  const theme = getBoardTheme(board.themeId);
  board.rollovers.forEach((rollover, index) => {
    const lit = Boolean(state?.rollovers[index]?.lit);

    context.save();
    context.fillStyle = lit ? theme.rolloverLitFill : theme.rolloverFill;
    context.beginPath();
    context.arc(rollover.x, rollover.y, rollover.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = lit ? theme.rolloverStrokeLit : theme.rolloverStroke;
    context.lineWidth = 4;
    context.stroke();
    context.restore();
  });
};

const drawFlipper = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  flipper: FlipperDefinition,
  angle: number,
): void => {
  const theme = getBoardTheme(board.themeId);
  const baseRadius = getFlipperBaseRadius(flipper);
  const tipRadius = getFlipperTipRadius(flipper);

  context.save();
  context.translate(flipper.x, flipper.y);
  context.rotate(angle);
  context.fillStyle = theme.flipperFill;
  traceFlipperPath(context, flipper);
  context.fill();

  context.strokeStyle = theme.flipperStroke;
  context.lineWidth = 4;
  context.stroke();

  context.fillStyle = theme.flipperCore;
  context.beginPath();
  context.arc(baseRadius * 0.6, 0, baseRadius * 0.32, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(
    flipper.length - tipRadius * 0.35,
    0,
    tipRadius * 0.2,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.restore();
};
