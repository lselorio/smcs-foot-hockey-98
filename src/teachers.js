// Unnamed St. Michael's Choir School Yard-Duty Teachers on 66 Bond!
// 1 teacher supervises each recess (shuffled per match so Morning, Lunch, and Afternoon each get a different teacher).
// No names are ever rendered on screen — pure visual & behavioural Easter eggs for those who recognize them.
//
// 1) M. L. Rouselle: Tall, thin, blonde French twin patrolling solo ("HEY! THIS IS NOT A FISH MARKET!")
// 2) M. D. Rouselle: Identical tall, thin, blonde French twin walking his mid-sized scruffy white dog on a leash
// 3) Mr. Cara: Tall Italian with curly dark hair & glasses watching the corner basketball games
// 4) Mr. Sowerby: Heavy-set adult with brown hair patrolling the yard — and hounding Istvan for his homework!

import { PALETTE } from './constants.js';
import { clampPlayerToCourt } from './physics.js';

export const TEACHER_PROFILES = [
  {
    id: 'l_rouselle',
    roleType: 'patrol_fish_market',
    tall: true,
    thin: true,
    beefy: false,
    skin: '#f3caa7',
    hair: '#e8c860',
    hairStyle: 'part',
    glasses: false,
    coatColor: '#3a4a66',
    coatShade: '#263348',
    tieColor: '#9c2c3c',
    pantsColor: '#282d38',
    shoesColor: '#1a1b22',
    scarfColor: '#c9384a',
    walkSpeed: 0.62,
    hasDog: false,
  },
  {
    id: 'd_rouselle',
    roleType: 'dog_walker',
    tall: true,
    thin: true,
    beefy: false,
    skin: '#f3caa7',
    hair: '#e8c860',
    hairStyle: 'part',
    glasses: false,
    coatColor: '#3a4a66',
    coatShade: '#263348',
    tieColor: '#9c2c3c',
    pantsColor: '#282d38',
    shoesColor: '#1a1b22',
    scarfColor: '#d4aa52',
    walkSpeed: 0.56,
    hasDog: true,
  },
  {
    id: 'cara',
    roleType: 'watch_hoops',
    tall: true,
    thin: false,
    beefy: false,
    skin: '#e7b58b',
    hair: '#1e1815',
    hairStyle: 'curly',
    glasses: true,
    coatColor: '#594234',
    coatShade: '#3d2c22',
    tieColor: '#255a8a',
    pantsColor: '#2b2f3a',
    shoesColor: '#1a1a20',
    scarfColor: '#d0ad67',
    walkSpeed: 0.58,
    hasDog: false,
  },
  {
    id: 'sowerby',
    roleType: 'homework_hound',
    tall: false,
    thin: false,
    beefy: true,
    skin: '#ecc09c',
    hair: '#5a3822',
    hairStyle: 'part',
    glasses: false,
    coatColor: '#4c4654',
    coatShade: '#342f3b',
    tieColor: '#7a2232',
    pantsColor: '#2a2e38',
    shoesColor: '#191a20',
    scarfColor: '#3f7ab5',
    walkSpeed: 0.66,
    hasDog: false,
  },
];

// Periphery patrol promenades hugging the bottom wall, left wall, and top-left corner of 66 Bond
// (no top-right corner patrol; ordered back-and-forth paths so teachers NEVER cut across the middle of the yard!)
const PERIMETER_PATHS = [
  // 0: Bottom red-brick wall & Basement 56 railing (from lower-left hoops across to the corner stairs)
  [
    { x: 156, y: 392 },
    { x: 238, y: 390 },
    { x: 324, y: 408 },
    { x: 378, y: 406 },
  ],
  // 1: Left wall promenade (between the top-left and lower-left corner hoops)
  [
    { x: 46, y: 184 },
    { x: 46, y: 240 },
    { x: 46, y: 294 },
  ],
  // 2: Top-left black-brick wall corner (between top-left hoop and top_yellow net)
  [
    { x: 146, y: 68 },
    { x: 208, y: 66 },
  ],
];

// Mr. Cara's periphery vantage spots hugging the left wall right beside the two corner basketball games!
const HOOPS_WATCH_SPOTS = [
  { x: 46, y: 184, watchX: 68, watchY: 116 }, // Left sideline just below top-left hoop
  { x: 46, y: 294, watchX: 88, watchY: 386 }, // Left sideline just above lower-left hoop
];

const SOWERBY_EXCHANGES = [
  { prompt: 'WHERE IS YOUR HOMEWORK?!', reply: null },
  { prompt: 'ISTVAN! YOUR HOMEWORK!', reply: null },
  { prompt: "I DON'T CARE IF IT'S IN\nSANSKRIT! HAND IT IN!", reply: null },
  { prompt: 'HAND IT IN, ISTVAN!', reply: null },
  { prompt: 'ISTVAN, NAME 3\nCITRUS FRUITS...', reply: 'ORANGE, LEMON...\nAPPLE PIE!' },
];

const ISTVAN_EXCUSES = [
  "IT'S IN MY LOCKER!",
  'I LEFT IT AT HOME!',
  'ALMOST DONE!',
];

const CARA_MUTTERINGS = [
  'IT FEELS LIKE A\nTERRA ORBIS DAY!',
  'DODGEBALL\nAFTER RECESS!',
];

// Shuffle all 4 teacher IDs at match start so Morning, Lunch, and Afternoon each feature a different teacher
export function createYardDutySchedule(rng = Math.random) {
  const ids = TEACHER_PROFILES.map((t) => t.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function createYardTeacher(teacherId, court, rng = Math.random) {
  const profile = TEACHER_PROFILES.find((t) => t.id === teacherId) || TEACHER_PROFILES[0];
  // Favor the bottom wall (~55%) and left wall (~30%), with occasional top-left corner (~15%); never top-right!
  const roll = rng();
  const pathIndex =
    profile.roleType === 'dog_walker'
      ? roll < 0.65
        ? 0
        : 1
      : roll < 0.55
      ? 0
      : roll < 0.85
      ? 1
      : 2;
  const path = PERIMETER_PATHS[pathIndex];
  let pathStep = Math.floor(rng() * path.length);
  let startX = path[pathStep].x;
  let startY = path[pathStep].y;
  let facingX = 0;
  let facingY = startY > 240 ? -1 : 1;

  if (profile.roleType === 'watch_hoops') {
    const spotIdx = Math.floor(rng() * HOOPS_WATCH_SPOTS.length);
    const spot = HOOPS_WATCH_SPOTS[spotIdx];
    startX = spot.x;
    startY = spot.y;
    facingX = 0.2;
    facingY = spotIdx === 0 ? -1 : 1;
  }

  const nextStep = Math.min(path.length - 1, Math.max(0, pathStep + (pathStep === path.length - 1 ? -1 : 1)));
  const teacher = {
    ...profile,
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    facingX,
    facingY,
    pathIndex,
    pathStep: nextStep,
    pathDir: pathStep === path.length - 1 ? -1 : 1,
    targetX: profile.roleType === 'watch_hoops' ? startX : path[nextStep].x,
    targetY: profile.roleType === 'watch_hoops' ? startY : path[nextStep].y,
    watchSpotIndex: startY < 240 ? 0 : 1,
    pauseTimer: 55 + Math.floor(rng() * 70),
    hitCooldown: 0,
    hitReactTimer: 0,
    calloutCooldown: 0,
    homeworkCooldown: 90,
    mutterCooldown: 150 + Math.floor(rng() * 130),
    pendingIstvanReply: 0,
    pendingIstvanTarget: null,
    pendingIstvanReplyText: null,
    animOffset: rng() * 6.28,
    dog: null,
  };

  if (profile.hasDog) {
    teacher.dog = {
      x: startX + 12,
      y: startY + (startY > 360 ? -8 : 8),
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      barkCooldown: 0,
      tugTimer: 0,
      hitCooldown: 0,
    };
  }

  // Keep spawn safely inside court & outside creases
  pushOutOfCreases(teacher, court);
  if (teacher.dog) {
    teacher.dog.x = teacher.x + 12;
    teacher.dog.y = teacher.y + (teacher.y > 360 ? -8 : 8);
  }
  return teacher;
}

// Gently keep a teacher outside both goal creases so they never camp inside a net
function pushOutOfCreases(entity, court) {
  if (!court || !court.nets) return;
  for (const net of court.nets) {
    const dx = entity.x - net.centerX;
    const dy = entity.y - net.centerY;
    const dist = Math.hypot(dx, dy);
    const safeR = (net.creaseRadius || 28) + 22;
    if (dist < safeR) {
      const nx = dist > 0.01 ? dx / dist : net.normalX;
      const ny = dist > 0.01 ? dy / dist : net.normalY;
      entity.x = net.centerX + nx * safeR;
      entity.y = net.centerY + ny * safeR;
    }
  }
}

// Keep teacher clear of faceoff circle when a new faceoff drops
export function clearTeacherFromFaceoff(teacher, court) {
  if (!teacher || !court) return;
  const dx = teacher.x - court.faceoffX;
  const dy = teacher.y - court.faceoffY;
  const dist = Math.hypot(dx, dy);
  if (dist < 48) {
    const nx = dist > 0.01 ? dx / dist : 1;
    const ny = dist > 0.01 ? dy / dist : -0.4;
    const mag = Math.hypot(nx, ny) || 1;
    teacher.x = court.faceoffX + (nx / mag) * 56;
    teacher.y = court.faceoffY + (ny / mag) * 56;
    pushOutOfCreases(teacher, court);
    if (teacher.dog) {
      teacher.dog.x = teacher.x + 15;
      teacher.dog.y = teacher.y + 5;
    }
  }
}

// Find Istvan anywhere on the yard (on either foot-hockey team, or undrafted in corner basketball!)
function findIstvanOnYard(game) {
  const onCourt = game.players.find((p) => p.name === 'ISTVAN');
  if (onCourt) return onCourt;
  if (game.hoopsGames) {
    for (const h of game.hoopsGames) {
      const hoopsIstvan = h.kids.find((k) => k.name === 'ISTVAN');
      if (hoopsIstvan) return hoopsIstvan;
    }
  }
  return null;
}

function triggerFishMarketCallout(teacher, game) {
  if (!teacher || teacher.calloutCooldown > 0) return;
  // Single multi-line callout rendered in view space so line 1 is ALWAYS cleanly above line 2 (even in rotated Lunch view!)
  game.addCallout(teacher.x, teacher.y - 24, 'HEY! THIS IS NOT\nA FISH MARKET!', '#ffe84d', 68);
  teacher.calloutCooldown = 210;
  teacher.hitReactTimer = 26;
}

// Called when a body check or cage-kick commotion happens on the blacktop!
export function notifyTeacherCommotion(teacher, x, y, game) {
  if (!teacher || teacher.roleType !== 'patrol_fish_market') return;
  if (teacher.calloutCooldown > 0) return;
  if (Math.hypot(teacher.x - x, teacher.y - y) < 135) {
    const dx = x - teacher.x;
    const dy = y - teacher.y;
    const mag = Math.hypot(dx, dy) || 1;
    teacher.facingX = dx / mag;
    teacher.facingY = dy / mag;
    triggerFishMarketCallout(teacher, game);
  }
}

function steerTeacherToward(t, tx, ty, speedScale = 1) {
  const dx = tx - t.x;
  const dy = ty - t.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const maxSpd = t.walkSpeed * speedScale;
  t.vx += nx * 0.09;
  t.vy += ny * 0.09;
  const cur = Math.hypot(t.vx, t.vy);
  if (cur > maxSpd) {
    t.vx = (t.vx / cur) * maxSpd;
    t.vy = (t.vy / cur) * maxSpd;
  }
  t.facingX = nx;
  t.facingY = ny;
  return true;
}

export function updateYardTeacher(teacher, game) {
  if (!teacher) return;
  const { ball, court } = game;

  if (teacher.hitCooldown > 0) teacher.hitCooldown--;
  if (teacher.hitReactTimer > 0) teacher.hitReactTimer--;
  if (teacher.calloutCooldown > 0) teacher.calloutCooldown--;
  if (teacher.homeworkCooldown > 0) teacher.homeworkCooldown--;
  if (teacher.mutterCooldown > 0) teacher.mutterCooldown--;

  // Deliver Istvan's paired punchline (e.g. "ORANGE, LEMON... APPLE PIE!") or nervous homework excuse!
  if (teacher.pendingIstvanReply > 0) {
    teacher.pendingIstvanReply--;
    if (teacher.pendingIstvanReply === 0 && teacher.pendingIstvanTarget) {
      const target = teacher.pendingIstvanTarget;
      const replyText =
        teacher.pendingIstvanReplyText ||
        ISTVAN_EXCUSES[Math.floor(Math.random() * ISTVAN_EXCUSES.length)];
      game.addCallout(target.x, target.y - 18, replyText, '#9be8ff', replyText.includes('\n') ? 82 : 54);
      teacher.pendingIstvanTarget = null;
      teacher.pendingIstvanReplyText = null;
    }
  }

  // === 1. MOVEMENT / PATROL AI ===
  if (teacher.hitReactTimer > 12) {
    // Brief startled pause after getting clipped by the tennis ball
    teacher.vx *= 0.72;
    teacher.vy *= 0.72;
  } else if (teacher.roleType === 'watch_hoops') {
    // Mr. Cara alternates leisurely between watching the top-left & lower-left corner basketball games!
    const spot = HOOPS_WATCH_SPOTS[teacher.watchSpotIndex] || HOOPS_WATCH_SPOTS[0];
    const distToSpot = Math.hypot(spot.x - teacher.x, spot.y - teacher.y);
    if (distToSpot > 6) {
      steerTeacherToward(teacher, spot.x, spot.y, 1.0);
    } else {
      teacher.vx *= 0.75;
      teacher.vy *= 0.75;
      // Face the active basketball in the hoop game he's watching!
      const hoopGame = game.hoopsGames?.[teacher.watchSpotIndex];
      const lookX = hoopGame ? hoopGame.bball.x : spot.watchX;
      const lookY = hoopGame ? hoopGame.bball.y : spot.watchY;
      const ldx = lookX - teacher.x;
      const ldy = lookY - teacher.y;
      const lmag = Math.hypot(ldx, ldy) || 1;
      teacher.facingX = ldx / lmag;
      teacher.facingY = ldy / lmag;

      // Mr. Cara periodically mutters to himself while watching the basketball players!
      if (teacher.mutterCooldown <= 0 && teacher.calloutCooldown <= 0) {
        const mutter = CARA_MUTTERINGS[Math.floor(Math.random() * CARA_MUTTERINGS.length)];
        game.addCallout(teacher.x, teacher.y - 25, mutter, '#f5e4b8', 74);
        teacher.mutterCooldown = 360 + Math.floor(Math.random() * 200);
        teacher.calloutCooldown = 120;
      }

      teacher.pauseTimer--;
      if (teacher.pauseTimer <= 0) {
        teacher.watchSpotIndex = (teacher.watchSpotIndex + 1) % HOOPS_WATCH_SPOTS.length;
        teacher.pauseTimer = 300 + Math.floor(Math.random() * 240);
      }
    }
  } else if (teacher.roleType === 'homework_hound') {
    // Mr. Sowerby: paces along the periphery mirroring Istvan's position and hounds him from the sideline!
    const istvan = findIstvanOnYard(game);
    if (istvan) {
      const path = PERIMETER_PATHS[teacher.pathIndex] || PERIMETER_PATHS[0];
      // Find the closest point along Mr. Sowerby's periphery promenade to Istvan (never wanders up mid-yard!)
      let bestPt = path[0];
      let bestDist = Infinity;
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const abLenSq = abx * abx + aby * aby || 1;
        const t = Math.max(0, Math.min(1, ((istvan.x - a.x) * abx + (istvan.y - a.y) * aby) / abLenSq));
        const px = a.x + abx * t;
        const py = a.y + aby * t;
        const d = Math.hypot(istvan.x - px, istvan.y - py);
        if (d < bestDist) {
          bestDist = d;
          bestPt = { x: px, y: py };
        }
      }
      const distToEdgeSpot = Math.hypot(bestPt.x - teacher.x, bestPt.y - teacher.y);
      if (distToEdgeSpot > 6) {
        steerTeacherToward(teacher, bestPt.x, bestPt.y, 1.05);
      } else {
        teacher.vx *= 0.76;
        teacher.vy *= 0.76;
      }
      // Keep eyes locked on Istvan while pacing the sideline!
      const dx = istvan.x - teacher.x;
      const dy = istvan.y - teacher.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01) {
        teacher.facingX = dx / dist;
        teacher.facingY = dy / dist;
      }
      if (dist < 135 && teacher.homeworkCooldown <= 0 && teacher.calloutCooldown <= 0) {
        const exchange = SOWERBY_EXCHANGES[Math.floor(Math.random() * SOWERBY_EXCHANGES.length)];
        const line = exchange.prompt;
        game.addCallout(teacher.x, teacher.y - 25, line, '#ffe84d', line.includes('\n') ? 76 : 62);
        teacher.homeworkCooldown = 270 + Math.floor(Math.random() * 140);
        teacher.calloutCooldown = 120;
        teacher.pendingIstvanReply = exchange.reply ? 56 : line.includes('\n') ? 54 : 42;
        teacher.pendingIstvanTarget = istvan;
        teacher.pendingIstvanReplyText = exchange.reply;
      }
    } else {
      stepGeneralPatrol(teacher, ball);
    }
  } else {
    // M. L. Rouselle & M. D. Rouselle: steady yard-duty stroll with supervising pauses!
    stepGeneralPatrol(teacher, ball);
  }

  teacher.x += teacher.vx;
  teacher.y += teacher.vy;
  teacher.vx *= 0.84;
  teacher.vy *= 0.84;

  clampPlayerToCourt(teacher, court.bounds, court.basementStairs, court.cornerStairs, court.protrudingRoom);
  pushOutOfCreases(teacher, court);

  // === 2. M. D. ROUSELLE'S SCRUFFY WHITE DOG ON A LEASH ===
  if (teacher.dog) {
    const dog = teacher.dog;
    if (dog.barkCooldown > 0) dog.barkCooldown--;
    if (dog.tugTimer > 0) dog.tugTimer--;
    if (dog.hitCooldown > 0) dog.hitCooldown--;

    // Ideal trotting spot just beside/ahead of M. D. Rouselle
    const sideX = -teacher.facingY;
    const sideY = teacher.facingX;
    let dtx = teacher.x + teacher.facingX * 14 + sideX * 10;
    let dty = teacher.y + teacher.facingY * 14 + sideY * 10;

    // Dog reacts excitedly when a tennis ball rolls nearby!
    const distBallToDog = Math.hypot(ball.x - dog.x, ball.y - dog.y);
    if (distBallToDog < 70 && ball.z < 18) {
      dtx = ball.x;
      dty = ball.y;
      dog.tugTimer = 18;
      if (dog.barkCooldown <= 0 && distBallToDog < 54) {
        game.addCallout(dog.x, dog.y - 13, 'WOOF!', '#ffffff');
        dog.barkCooldown = 140;
      }
    }

    const ddx = dtx - dog.x;
    const ddy = dty - dog.y;
    const ddist = Math.hypot(ddx, ddy);
    if (ddist > 2) {
      const spd = dog.tugTimer > 0 ? 1.15 : 0.78;
      dog.vx += (ddx / ddist) * 0.14;
      dog.vy += (ddy / ddist) * 0.14;
      const cur = Math.hypot(dog.vx, dog.vy);
      if (cur > spd) {
        dog.vx = (dog.vx / cur) * spd;
        dog.vy = (dog.vy / cur) * spd;
      }
      dog.facingX = ddx / ddist;
      dog.facingY = ddy / ddist;
    }

    dog.x += dog.vx;
    dog.y += dog.vy;
    dog.vx *= 0.82;
    dog.vy *= 0.82;

    // Leash constraint: never stretches further than 22px from M. D. Rouselle along the periphery!
    const lx = dog.x - teacher.x;
    const ly = dog.y - teacher.y;
    const leashLen = Math.hypot(lx, ly);
    const maxLeash = dog.tugTimer > 0 ? 22 : 17;
    if (leashLen > maxLeash && leashLen > 0.01) {
      dog.x = teacher.x + (lx / leashLen) * maxLeash;
      dog.y = teacher.y + (ly / leashLen) * maxLeash;
    }

    clampPlayerToCourt(dog, court.bounds, court.basementStairs, court.cornerStairs, court.protrudingRoom);
    pushOutOfCreases(dog, court);
  }

  // === 3. IN-PLAY COLLISIONS: SKATER SPACING & TENNIS BALL DEFLECTIONS ===
  const teacherRadius = teacher.beefy ? 11 : 10;
  for (const p of game.players) {
    if (p.role === 'G') continue;
    const dx = p.x - teacher.x;
    const dy = p.y - teacher.y;
    const dist = Math.hypot(dx, dy);
    if (dist < teacherRadius && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (teacherRadius - dist) * 0.65;
      p.x += nx * push;
      p.y += ny * push;
      p.vx += nx * 0.25;
      p.vy += ny * 0.25;
      teacher.x -= nx * push * 0.12;
      teacher.y -= ny * push * 0.12;
    }

    if (teacher.dog) {
      const dog = teacher.dog;
      const ddx = p.x - dog.x;
      const ddy = p.y - dog.y;
      const ddist = Math.hypot(ddx, ddy);
      if (ddist < 9.5 && ddist > 0.01) {
        const nx = ddx / ddist;
        const ny = ddy / ddist;
        const push = (9.5 - ddist) * 0.55;
        p.x += nx * push;
        p.y += ny * push;
        dog.x -= nx * push * 0.45;
        dog.y -= ny * push * 0.45;
      }
    }
  }

  // Tennis ball deflecting off the yard-duty teacher (tall adult hitbox up to z = 24!)
  if (!ball.owner && ball.z < 24 && teacher.hitCooldown <= 0) {
    const dx = ball.x - teacher.x;
    const dy = ball.y - teacher.y;
    const dist = Math.hypot(dx, dy);
    const hitR = teacher.beefy ? 11.5 : 10;
    if (dist < hitR && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = teacher.x + nx * (hitR + 1.5);
      ball.y = teacher.y + ny * (hitR + 1.5);
      const spd = Math.max(1.6, Math.hypot(ball.vx, ball.vy) * 0.72);
      ball.vx = nx * spd;
      ball.vy = ny * spd;
      ball.vz = Math.max(ball.vz, 1.3);
      ball.pickupCooldown = 6;
      teacher.hitCooldown = 28;
      teacher.hitReactTimer = 24;
      teacher.facingX = nx;
      teacher.facingY = ny;

      if (teacher.roleType === 'patrol_fish_market') {
        game.onTeacherHit(teacher.x, teacher.y, null);
        triggerFishMarketCallout(teacher, game);
      } else {
        const reactions =
          teacher.roleType === 'dog_walker'
            ? ['ATTENTION!', 'WATCH IT!']
            : teacher.roleType === 'watch_hoops'
            ? ['WATCH IT!', 'CAREFUL!']
            : ['HEY!', 'CAREFUL!', 'WATCH IT!'];
        const msg = teacher.calloutCooldown <= 0 ? reactions[Math.floor(Math.random() * reactions.length)] : null;
        if (msg) teacher.calloutCooldown = 85;
        game.onTeacherHit(teacher.x, teacher.y, msg);
      }
      return;
    }
  }

  // Tennis ball deflecting off M. D. Rouselle's scruffy white dog!
  if (teacher.dog && !ball.owner && ball.z < 11 && teacher.dog.hitCooldown <= 0) {
    const dog = teacher.dog;
    const dx = ball.x - dog.x;
    const dy = ball.y - dog.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8.5 && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = dog.x + nx * 9.5;
      ball.y = dog.y + ny * 9.5;
      const spd = Math.max(1.8, Math.hypot(ball.vx, ball.vy) * 0.76);
      ball.vx = nx * spd;
      ball.vy = ny * spd;
      ball.vz = Math.max(ball.vz, 1.5);
      ball.pickupCooldown = 6;
      dog.hitCooldown = 26;
      dog.facingX = nx;
      dog.facingY = ny;
      game.onTeacherHit(dog.x, dog.y, 'WOOF!');
    }
  }
}

function stepGeneralPatrol(teacher, ball) {
  const path = PERIMETER_PATHS[teacher.pathIndex] || PERIMETER_PATHS[0];
  const distToTarget = Math.hypot(teacher.targetX - teacher.x, teacher.targetY - teacher.y);
  if (distToTarget > 6) {
    steerTeacherToward(teacher, teacher.targetX, teacher.targetY, 1.0);
  } else {
    teacher.vx *= 0.75;
    teacher.vy *= 0.75;
    // Pause along the wall/sideline and turn to watch the play while supervising!
    const bdx = ball.x - teacher.x;
    const bdy = ball.y - teacher.y;
    const bmag = Math.hypot(bdx, bdy) || 1;
    teacher.facingX = bdx / bmag;
    teacher.facingY = bdy / bmag;

    teacher.pauseTimer--;
    if (teacher.pauseTimer <= 0) {
      let nextStep = (teacher.pathStep ?? 0) + (teacher.pathDir || 1);
      if (nextStep >= path.length) {
        teacher.pathDir = -1;
        nextStep = Math.max(0, path.length - 2);
      } else if (nextStep < 0) {
        teacher.pathDir = 1;
        nextStep = Math.min(path.length - 1, 1);
      }
      teacher.pathStep = nextStep;
      const wp = path[nextStep];
      teacher.targetX = wp.x;
      teacher.targetY = wp.y;
      teacher.pauseTimer = 110 + Math.floor(Math.random() * 130);
    }
  }
}

// ============================================================================
// 16-BIT PIXEL ART: YARD-DUTY TEACHER (TALLER ADULT SPRITE) + SCRUFFY WHITE DOG
// ============================================================================

export function drawYardTeacher(ctx, t, tick, isSnow = false) {
  const x = Math.round(t.x);
  const y = Math.round(t.y);
  const speed = Math.hypot(t.vx, t.vy);
  const stride = speed > 0.14 ? Math.sin(tick * 0.24 + t.animOffset) : 0;
  const bob = speed > 0.14 ? Math.abs(Math.round(stride)) : 0;
  const facingUp = t.facingY < -0.35;
  const flipX = t.facingX < -0.25 ? -1 : 1;
  const hop = t.hitReactTimer > 14 ? 2 : 0;

  // Ground shadow
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, t.beefy ? 8.5 : t.thin ? 5.5 : 6.5, t.beefy ? 3.5 : 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Adult height lift (+4..5px taller than kids so teachers read instantly as adults!)
  const adultLift = t.tall ? 5 : 3;
  const bw = t.beefy ? 2 : t.thin ? -1 : 0;
  const bh = t.beefy ? 1 : 0;

  // Trousers & adult dress shoes
  const leftLegY = y - 1 - hop + Math.round(stride * 1.6);
  const rightLegY = y - 1 - hop - Math.round(stride * 1.6);
  ctx.fillStyle = t.pantsColor;
  if (t.beefy) {
    ctx.fillRect(x - 5, y - 6 - adultLift - bob - hop, 4, 5 + adultLift);
    ctx.fillRect(x + 1, y - 6 - adultLift - bob - hop, 4, 5 + adultLift);
  } else if (t.thin) {
    ctx.fillRect(x - 3, y - 6 - adultLift - bob - hop, 2, 5 + adultLift);
    ctx.fillRect(x + 1, y - 6 - adultLift - bob - hop, 2, 5 + adultLift);
  } else {
    ctx.fillRect(x - 4, y - 6 - adultLift - bob - hop, 3, 5 + adultLift);
    ctx.fillRect(x + 1, y - 6 - adultLift - bob - hop, 3, 5 + adultLift);
  }

  ctx.fillStyle = '#12151f';
  ctx.fillRect(x - 5 - (t.beefy ? 1 : 0), leftLegY - 1, 5 + (t.beefy ? 1 : 0), 3);
  ctx.fillRect(x, rightLegY - 1, 5 + (t.beefy ? 1 : 0), 3);
  ctx.fillStyle = t.shoesColor;
  ctx.fillRect(x - 4 - (t.beefy ? 1 : 0), leftLegY, 3 + (t.beefy ? 1 : 0), 2);
  ctx.fillRect(x + 1, rightLegY, 3 + (t.beefy ? 1 : 0), 2);

  // Adult torso: tailored sport coat / blazer (longer winter overcoat + scarf on Snow Day!)
  const ty = y - 14 - adultLift - bob - hop;
  const coatH = isSnow ? 11 + bh : 9 + bh;
  ctx.fillStyle = '#12151f';
  ctx.fillRect(x - 6 - bw, ty - 1, 12 + bw * 2, coatH + 2);
  ctx.fillStyle = t.coatColor;
  ctx.fillRect(x - 5 - bw, ty, 10 + bw * 2, coatH);
  ctx.fillStyle = t.coatShade;
  ctx.fillRect(x - 5 - bw, ty + coatH - 2, 10 + bw * 2, 2);

  if (!facingUp) {
    // Crisp white dress shirt V-collar & tie under teacher's blazer
    ctx.fillStyle = '#f2f5fa';
    ctx.fillRect(x - 2, ty, 4, 4);
    ctx.fillStyle = t.tieColor;
    ctx.fillRect(x - 1, ty + 1, 2, 5);
    // Warm winter scarf wrapped around neck on Snow Day!
    if (isSnow) {
      ctx.fillStyle = t.scarfColor;
      ctx.fillRect(x - 4 - bw, ty, 8 + bw * 2, 2);
      ctx.fillRect(x + 1, ty + 2, 2, 4);
    }
  } else if (isSnow) {
    ctx.fillStyle = t.scarfColor;
    ctx.fillRect(x - 4 - bw, ty, 8 + bw * 2, 2);
  }

  // Arms (raised briefly when startled/scolding, otherwise relaxed adult stroll)
  const armW = t.beefy ? 3 : 2;
  const armSwing = Math.round(stride * 1.2);
  ctx.fillStyle = t.coatColor;
  if (t.hitReactTimer > 0) {
    ctx.fillRect(x - 5 - bw - armW, ty - 1, armW, 5);
    ctx.fillRect(x + 5 + bw, ty - 1, armW, 5);
    ctx.fillStyle = t.skin;
    ctx.fillRect(x - 5 - bw - armW, ty - 2, armW, 2);
    ctx.fillRect(x + 5 + bw, ty - 2, armW, 2);
  } else {
    ctx.fillRect(x - 5 - bw - armW, ty + 1 - armSwing, armW, 6);
    ctx.fillRect(x + 5 + bw, ty + 1 + armSwing, armW, 6);
    ctx.fillStyle = t.skin;
    ctx.fillRect(x - 5 - bw - armW, ty + 6 - armSwing, armW, 2);
    ctx.fillRect(x + 5 + bw, ty + 6 + armSwing, armW, 2);
  }

  // Head
  const hy = ty - 7;
  const hw = t.beefy ? 1 : 0;
  ctx.fillStyle = '#12151f';
  ctx.fillRect(x - 5 - hw, hy - 1, 10 + hw * 2, 8);
  ctx.fillStyle = t.skin;
  ctx.fillRect(x - 4 - hw, hy, 8 + hw * 2, 6);

  // Hair styles (distinctive curly Italian hair for Mr. Cara, blonde twin cut for Rouselles, brown hair for Sowerby)
  ctx.fillStyle = t.hair;
  if (t.hairStyle === 'curly') {
    // Full curly dark hair silhouette with textured curls along crown & temples
    ctx.fillRect(x - 5 - hw, hy - 2, 10 + hw * 2, 3);
    ctx.fillRect(x - 4, hy - 3, 2, 1);
    ctx.fillRect(x - 1, hy - 3, 3, 1);
    ctx.fillRect(x + 3, hy - 3, 2, 1);
    ctx.fillRect(x - 5 - hw, hy + 1, 2, 2);
    ctx.fillRect(x + 4 + hw, hy + 1, 2, 2);
  } else {
    ctx.fillRect(x - 4 - hw, hy - 2, 8 + hw * 2, 3);
    ctx.fillRect(x - 4 - hw, hy, 2, 2);
  }

  // Face (glasses with lens glint for Mr. Cara!)
  if (!facingUp) {
    if (t.glasses) {
      const glx = x + (flipX > 0 ? 0 : -1);
      ctx.fillStyle = '#181e2c';
      ctx.fillRect(glx - 3, hy + 1, 3, 3);
      ctx.fillRect(glx + 1, hy + 1, 3, 3);
      ctx.fillRect(glx, hy + 2, 1, 1);
      ctx.fillStyle = '#d4eeff';
      ctx.fillRect(glx - 2, hy + 2, 1, 1);
      ctx.fillRect(glx + 2, hy + 2, 1, 1);
    } else {
      ctx.fillStyle = '#12151f';
      ctx.fillRect(x - 2 + (flipX > 0 ? 0 : -1), hy + 2, 1, 2);
      ctx.fillRect(x + 1 + (flipX > 0 ? 1 : 0), hy + 2, 1, 2);
    }
  } else {
    ctx.fillStyle = t.hair;
    ctx.fillRect(x - 4 - hw, hy + 1, 8 + hw * 2, 4);
  }
}

// Draw M. D. Rouselle's mid-sized scruffy white dog + leash line to his hand!
export function drawScruffyDog(ctx, dog, ownerX, ownerY, tick) {
  const x = Math.round(dog.x);
  const y = Math.round(dog.y);
  const dir = dog.facingX < -0.15 ? -1 : 1;
  const spd = Math.hypot(dog.vx, dog.vy);
  const trot = spd > 0.12 ? Math.round(Math.sin(tick * 0.42)) : 0;
  const wag = Math.round(Math.sin(tick * (dog.tugTimer > 0 ? 0.6 : 0.28)) * 1.5);

  // Leash connecting M. D. Rouselle's hand to the dog's red collar!
  const handX = Math.round(ownerX + dir * 5);
  const handY = Math.round(ownerY - 12);
  const collarX = x + dir * 3;
  const collarY = y - 5;
  ctx.save();
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  const sagY = Math.max(handY, collarY) + (dog.tugTimer > 0 ? 1 : 4);
  ctx.quadraticCurveTo((handX + collarX) / 2, sagY, collarX, collarY);
  ctx.stroke();
  ctx.restore();

  // Ground shadow
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated trotting paws
  ctx.fillStyle = '#181c26';
  ctx.fillRect(x - 4, y - 2 + trot, 2, 3);
  ctx.fillRect(x + 2, y - 2 - trot, 2, 3);
  ctx.fillStyle = '#eef2f7';
  ctx.fillRect(x - 4, y - 2 + trot, 2, 2);
  ctx.fillRect(x + 2, y - 2 - trot, 2, 2);

  // Scruffy fluffy white body (mid-sized terrier/mutt silhouette)
  ctx.fillStyle = '#181c26';
  ctx.fillRect(x - 6, y - 7, 12, 6);
  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(x - 5, y - 6, 10, 4);
  // Scruffy fur texture flecks
  ctx.fillStyle = '#d3dce8';
  ctx.fillRect(x - 3, y - 5, 2, 2);
  ctx.fillRect(x + 1, y - 4, 2, 1);
  // Scruffy back tuft
  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(x - 2, y - 7, 3, 1);

  // Wagging scruffy white tail
  const tailX = dir > 0 ? x - 6 : x + 5;
  ctx.fillStyle = '#181c26';
  ctx.fillRect(tailX - 1, y - 9 + wag, 3, 3);
  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(tailX, y - 8 + wag, 2, 2);

  // Red collar
  ctx.fillStyle = '#d93848';
  ctx.fillRect(dir > 0 ? x + 2 : x - 4, y - 6, 2, 3);

  // Scruffy head, floppy ears, dark eyes & nose
  const hx = dir > 0 ? x + 3 : x - 7;
  ctx.fillStyle = '#181c26';
  ctx.fillRect(hx - 1, y - 10, 6, 5);
  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(hx, y - 9, 4, 3);
  // Scruffy muzzle & ear tuft
  ctx.fillStyle = '#d3dce8';
  ctx.fillRect(dir > 0 ? hx : hx + 3, y - 9, 1, 2);
  ctx.fillStyle = '#151822';
  // Eye + nose
  ctx.fillRect(dir > 0 ? hx + 2 : hx + 1, y - 8, 1, 1);
  ctx.fillRect(dir > 0 ? hx + 4 : hx - 1, y - 7, 1, 1);
}
