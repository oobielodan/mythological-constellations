(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const canvas = $("sky");
  const ctx = canvas.getContext("2d", { alpha: false });

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const smoothstep = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  const TAU = Math.PI * 2;
  const STAR_X = [0.105, 0.379444, 0.642778, 0.895];
  const TOP_Y = 0.22;
  const BOTTOM_Y = 0.675;
  const DESIGN_ASPECT = 16 / 9;

  let W = 1, H = 1;
  let scale = 1;
  let lastFrame = 0, fpsFrames = 0, fpsStart = 0, fps = 0, packets = 0;

  function getSkyBounds() {
    const aspect = W / H;
    let width, height, left, top;

    if (aspect > DESIGN_ASPECT) {
      height = H;
      width = H * DESIGN_ASPECT;
      left = (W - width) / 2;
      top = 0;
    } else {
      width = W;
      height = W / DESIGN_ASPECT;
      left = 0;
      top = (H - height) / 2;
    }

    return { left, right: left + width, top, bottom: top + height, width, height };
  }

  function mapSkyPoint(nx, ny) {
    const b = getSkyBounds();
    return { x: b.left + nx * b.width, y: b.top + (1 - ny) * b.height };
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    scale = Math.min(1, 1920 / W, 1080 / H);
    canvas.width = Math.max(1, Math.round(W * scale));
    canvas.height = Math.max(1, Math.round(H * scale));
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }
  
  window.addEventListener("resize", resize);
  resize();
  
  const SVG_HEIGHT = 1067;
  const GREAT_BEAR_PATH = 
    `M870 946L787 839.5L742 714L710 586
     M710 586L554 489.5L460 453L207 450
     M710 586L1214 561.5
     M742 714L1124 747.5
     M1124 747.5L1214 561.5
     M1124 747.5L1337 793.5
     M1214 561.5L1479.5 546L1716 576L1369.5 677L1337 793.5
     M787 839.5L915 922
     M1463 980.5L1382 884.5L1337 793.5
     M1382 884.5L1500.5 960`;

  const FISHER_PATH = 
    `M1303.5 722L1716 576L1479.5 546L1214 561.5
     M742 714L1124 747.5L1303.5 722
     M1303.5 722L1382 884.5
     M1214 561.5L1124 747.5
     M1214 561.5L710 586
     M742 714L676.5 869
     M742 714L710 586
     M710 586L554 489.5L460 453L207 450`;

  const BEAR_ANCHORS = [
    { x: 207, y: 450 },
    { x: 710, y: 586 },
    { x: 1214, y: 561.5 },
    { x: 1716, y: 576 },
  ];

  const URSA_TARGETS = BEAR_ANCHORS.map((p) =>
    Math.round((100 * (1 - p.y / SVG_HEIGHT - TOP_Y)) / (BOTTOM_Y - TOP_Y)),
  );

  const BEAR_STARS = [
    [461, 453], [554, 490], [1479, 546], [743, 714], [788, 840], 
    [869, 945], [914, 921], [1124, 747], [1370, 677], [1337, 794], 
    [1383, 885], [1462, 980], [1500, 960],
  ];

  const FISHER_STARS = [
    [461, 453], [554, 490], [1479, 546], [743, 714], [677, 868],
    [1124, 747], [1304, 722], [1383, 885],
  ];

  function svgSegments(path) {
    const segments = [];
    const re = /([ML])\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g;
    let prev = null; let m;
    
    while ((m = re.exec(path))) {
      const point = { x: Number(m[2]), y: Number(m[3]) };

      if (m[1] === "L" && prev) {
        segments.push({
          a: prev,
          b: point,
          length: Math.hypot(point.x - prev.x, point.y - prev.y),
        });
      }

      prev = point;
    }
    return segments;
  }

  const SCORPIUS_PATH = `M1712.5 294.5L1409 498 M1409 498L1221.5 510.5L933 620L680.5 875L500.5 870L334.5 769L202 560L367 360 M1409 498L1712.5 456.5 M1409 498L1617 614`;
  const NANABOUJOU_PATH = `M933 620L1221.5 510.5L1409 498L1712 456.5 M1618 614L1712 456.5L1708.5 298.5`;
  const SCORPIUS_ANCHORS = [{x:203,y:560},{x:681,y:875},{x:1222.5,y:510.5},{x:1712,y:456.5}];
  const SCORPIUS_TARGETS = SCORPIUS_ANCHORS.map(p => Math.round(100*(1-p.y/SVG_HEIGHT-TOP_Y)/(BOTTOM_Y-TOP_Y)));
  const SCORPIUS_STARS = [[1709,298],[1410,498],[934,620],[1617,614],[335,769],[366,361],[500.5,870]];
  const NANABOUJOU_STARS = [[1709,298],[1410,498],[934,620],[1618,613],[1653,556]];

  // Latest Orion / First Slender One traced paths.
  // Revised traced constellation paths, December 17.
  const ORION_PATH = `M1056 260.5L970 475.5
    M970 187L1018.5 206.5L1056 260.5L1065.5 301.5L1092 400.5L1071.5 438.5
    M970 475.5L1018.5 686
    M970 475.5L847 413L742.5 550.5
    M742.5 550.5L661.5 512.5L531 413L516.5 225
    M661.5 512.5L553.5 380L568 178
    M742.5 550.5L977.5 763
    M977.5 763L1041 1010L1256.5 847L1018.5 686
    M977.5 763L1002 728L1018.5 686`;
  const FIRST_SLENDER_ONE_PATH = `M651 503L742.5 552.5
    M651 503L618.5 556L563 523L613 446.5L679.5 467.5L651 503
    M742.5 552.5L977.5 763
    M742.5 552.5L847 413.5
    M742.5 552.5L969.5 475.5
    M742.5 552.5L1018.5 686.5
    M977.5 763L1002 728L1018.5 686L1108.5 717.5L1253.5 846
    M977.5 763L1084 862L1041 1010.5
    M887 148.5L1038.5 316.5L1049.5 361.5L1076 467.5`;
  const ORION_ANCHORS = [{x:241,y:737},{x:743,y:552},{x:1254,y:846},{x:1679,y:459}];
  const ORION_TARGETS = ORION_ANCHORS.map(p => Math.round(100*(1-p.y/SVG_HEIGHT-TOP_Y)/(BOTTOM_Y-TOP_Y)));
  const ORION_STARS = [
    [568,178], [516,225], [554,379], [531,413], [661,512],
    [847,414], [970,476], [978,763], [1002,728], [1019,686],
    [1041,1010], [970,187], [1020,207], [1056,261],
    [1065,301], [1071,438], [1092,401],
  ];
  const FIRST_SLENDER_ONE_STARS = [
    [613,447], [564,524], [619,556], [651,503], [680,467],
    [847,414], [970,476], [978,763], [1002,728], [1019,686],
    [1041,1010], [888,149], [1049,361], [1038,315], [1075,466],
  ];
  // Leo and Great Panther share four physical slider stars.
  const LEO_PATH = `M1127.5 495.5L740 474.5L240 729.5L740.5 620
    M740 474.5L740.5 620
    M740.5 620L1219 708.5L1214 578L1127.5 495.5
    M1127.5 495.5L1143 396L1290.5 310.5L1337.5 380`;
  const GREAT_PANTHER_PATH = `M1726 818L1678 821.5L1219 708.5L1214 578L1127.5 495.5L1143 396L1290.5 310.5L1337.5 380
    M1726 818L1735 801L1800 811.5L1827.5 831.5L1800 875.5L1769.5 878L1726 818`;
  const LEO_ANCHORS = [{x:240,y:730},{x:740,y:619},{x:1219,y:708},{x:1678,y:821}];
  const LEO_TARGETS = LEO_ANCHORS.map(p => Math.round(100*(1-p.y/SVG_HEIGHT-TOP_Y)/(BOTTOM_Y-TOP_Y)));
  const LEO_STARS = [[740,475],[1127,495],[1214,578],[1143,396],[1337,380],[1290,311]];
  const GREAT_PANTHER_STARS = [[1800,812],[1827,832],[1801,875],[1127,495],[1214,578],
    [1143,396],[1337,380],[1290,311],[1726,818],[1736,801],[1770,877]];
  const leoSegments = svgSegments(LEO_PATH);
  const pantherSegments = svgSegments(GREAT_PANTHER_PATH);
  const orionSegments = svgSegments(ORION_PATH);
  const firstSlenderOneSegments = svgSegments(FIRST_SLENDER_ONE_PATH);
  const scorpiusSegments = svgSegments(SCORPIUS_PATH);
  const nanaboujouSegments = svgSegments(NANABOUJOU_PATH);
  const bearSegments = svgSegments(GREAT_BEAR_PATH);
  const fisherSegments = svgSegments(FISHER_PATH);

  // Only the four supported slider targets. Artwork and traced paths live below.
  const CONSTELLATIONS = [
    { name: "Orion", myth: "The Hunter", story: "Orion is the great hunter of Greek myth. Three stars form his famous belt, framed by bright stars marking his shoulders and feet.", target: ORION_TARGETS },
    { name: "Leo", myth: "The Lion", story: "Leo represents the mighty lion of ancient stories, often associated with the Nemean Lion. Its curved sickle of stars outlines the lion’s head.", target: LEO_TARGETS },
    { name: "Scorpius", myth: "The Scorpion", story: "Scorpius winds across the sky with a hooked tail. In Greek mythology, a scorpion is linked to the fate of Orion the hunter.", target: SCORPIUS_TARGETS },
    { name: "Ursa Major", myth: "The Great Bear", story: "The Great Bear is the full Ursa Major constellation. Its stars have been connected into different figures and stories across cultures.", target: URSA_TARGETS },
  ];

  let source = "simulation";
  const values = [35, 35, 35, 35];
  const renderValues = values.slice();

  let nearestIndex = 0;
  let nearestDistance = 100;
  let lockedIndex = -1;
  let candidateIndex = -1;
  let candidateSince = 0;
  let reveal = 0;
  let elapsed = 0;
  let paused = false;
  let lockedSince = null;
  let completedIndex = -1; // Prevent rediscovery until sliders move away.
  const RETURN_TO_SEARCH_DELAY = 10; // Seconds after final artwork fade completes.

  // Shared timeline for every cultural interpretation pair, in seconds.
  const TIMING = Object.freeze({
    draw: 5, imageDelay: 0.5, imageFade: 2, hold: 3,
    transition: 2, clear: 2, combinedLines: 3, finalArtwork: 2,
  });
  const TIMES = (() => {
    const firstImage = TIMING.draw + TIMING.imageDelay;
    const firstEnd = firstImage + TIMING.imageFade + TIMING.hold;
    const second = firstEnd + TIMING.transition;
    const secondImage = second + TIMING.draw + TIMING.imageDelay;
    const combined = secondImage + TIMING.imageFade + TIMING.hold;
    const combinedLines = combined + TIMING.clear;
    return { firstImage, firstEnd, second, secondImage, combined,
      combinedLines, combinedArtwork: combinedLines + TIMING.combinedLines };
  })();
  const animation = {
    first: 0, second: 0, firstImage: 0, secondImage: 0,
    combined: 0, firstVisible: 0, secondVisible: 0,
  };
  function resetAnimation() {
    for (const key of Object.keys(animation)) animation[key] = 0;
  }
  function updateAnimation() {
    if (lockedIndex < 0 || lockedSince === null) {
      resetAnimation();
      return;
    }
    const t = elapsed - lockedSince;
    animation.first = smoothstep(t / TIMING.draw);
    animation.firstImage = smoothstep((t - TIMES.firstImage) / TIMING.imageFade);
    animation.second = smoothstep((t - TIMES.second) / TIMING.draw);
    animation.secondImage = smoothstep((t - TIMES.secondImage) / TIMING.imageFade);
    animation.combined = smoothstep((t - TIMES.combinedLines) / TIMING.combinedLines);
    const exit = 1 - smoothstep((t - TIMES.firstEnd) / TIMING.transition);
    animation.firstVisible = Math.max(animation.first * exit, animation.combined);
    animation.secondVisible = Math.max(animation.second, animation.combined);
  }

  // Preserve traced artwork paths and alignment independently from timing.
  function loadArtwork(filename) {
    const image = new Image();
    const state = { image, ready: false };
    image.onload = () => { state.ready = true; };
    image.onerror = () => console.warn("Missing images/" + filename);
    image.src = "images/" + filename;
    return state;
  }
  const leoArtwork = loadArtwork("leo.png");
  const pantherArtwork = loadArtwork("panther.png");
  const orionArtwork = loadArtwork("orion.png");
  const slenderArtwork = loadArtwork("first-slim-one.png");
  const scorpiusArtwork = loadArtwork("scropius.png");
  const nanaboujouArtwork = loadArtwork("nanaboujou.png");
  const bearArtwork = loadArtwork("the-great-bear.png");
  const fisherArtwork = loadArtwork("fisher.png");

  const leoFit = { x: 0, y: 0, width: 1, height: 1, rotation: 0 };
  const pantherFit = { x: 0.295, y: 0.075, width: 0.655, height: 0.6, rotation: 2 };
  const orionFit = { x: 0.11, y: -0.14, width: 0.775, height: 1.005, rotation: -24 };
  const slenderFit = { x: -0.185, y: 0.29, width: 0.795, height: 0.889, rotation: -38.5 };
  const scorpiusFit = { x: 0, y: -0.035, width: 0.895, height: 0.825, rotation: 0 };
  const nanaboujouFit = { x: 0.13, y: 0, width: 0.82, height: 0.805, rotation: 0 };
  const bearFit = { x: 0.03, y: 0.055, width: 0.889, height: 0.775, rotation: 0 };
  const fisherFit = { x: -0.01, y: 0.01, width: 0.97, height: 0.85, rotation: 0 };

  const PAIRS = {
    "Orion": {
      first: { segments: orionSegments, stars: ORION_STARS, artwork: orionArtwork, fit: orionFit },
      second: { segments: firstSlenderOneSegments, stars: FIRST_SLENDER_ONE_STARS, artwork: slenderArtwork, fit: slenderFit },
      projector: (p) => projectPairedPoint(p, ORION_ANCHORS),
      secondStory: ["Diné (Navajo) sky tradition", "Átsé Ets’ózí (First Slender One)", "In Diné astronomy, First Slender One is associated with protection and appears in the region of the sky known as Orion."],
      combinedStory: ["One sky, different stories", "Orion & First Slender One", "The same stars carry distinct meanings in Greek and Diné sky traditions."],
    },
    "Leo": {
      first: { segments: leoSegments, stars: LEO_STARS, artwork: leoArtwork, fit: leoFit },
      second: { segments: pantherSegments, stars: GREAT_PANTHER_STARS, artwork: pantherArtwork, fit: pantherFit },
      projector: (p) => projectPairedPoint(p, LEO_ANCHORS),
      secondStory: ["Anishinaabe sky tradition", "The Great Underwater Panther", "Mishi Bizhiw, the Great Underwater Panther, is represented in Anishinaabe sky knowledge through stars that extend beyond the familiar figure of Leo."],
      combinedStory: ["One sky, different stories", "Leo & The Great Panther", "The stars of Leo can be interpreted through different cultural sky traditions, including the Great Underwater Panther."],
    },
    "Scorpius": {
      first: { segments: scorpiusSegments, stars: SCORPIUS_STARS, artwork: scorpiusArtwork, fit: scorpiusFit },
      second: { segments: nanaboujouSegments, stars: NANABOUJOU_STARS, artwork: nanaboujouArtwork, fit: nanaboujouFit },
      projector: (p) => projectPairedPoint(p, SCORPIUS_ANCHORS),
      secondStory: ["Ojibwe (Anishinaabe) sky tradition", "Nanaboujou", "In Ojibwe sky traditions, Nanaboujou is a powerful spirit, trickster, and cultural hero. His constellation appears in the summer sky, depicting him aiming a bow and arrow toward the Great Underwater Panther."],
      combinedStory: ["One sky, different stories", "Scorpius & Nanaboujou", "The same stars can be connected into different figures, including Scorpius and Nanaboujou."],
    },
    "Ursa Major": {
      first: { segments: bearSegments, stars: BEAR_STARS, artwork: bearArtwork, fit: bearFit },
      second: { segments: fisherSegments, stars: FISHER_STARS, artwork: fisherArtwork, fit: fisherFit },
      projector: (p) => projectPairedPoint(p, BEAR_ANCHORS),
      secondStory: ["Ojibwe sky tradition", "The Fisher", "In this Ojibwe interpretation, the stars of the Great Bear form the Fisher, an animal whose story is connected to the changing seasons."],
      combinedStory: ["One sky, different stories", "The Great Bear & The Fisher", "The same stars can hold different meanings. The Great Bear and the Ojibwe Fisher reveal two interpretations of the same night sky."],
    },
  };
  let artworkCalibration = false;
  let calibrationTarget = "bear";
  const calibrationFits = { bear: bearFit, fisher: fisherFit, scorpius: scorpiusFit,
    nanaboujou: nanaboujouFit, orion: orionFit, slender: slenderFit,
    leo: leoFit, panther: pantherFit };

  const MATCH_ENTER = 9.5;
  const MATCH_EXIT = 15;
  const MATCH_HOLD = 0.7;
  const ANIMATION_END = TIMES.combinedArtwork + TIMING.finalArtwork;

  function apply(next) {
    if (!Array.isArray(next) || next.length !== 4) return;
    next.forEach((v, i) => (values[i] = clamp(Number(v) || 0, 0, 100)));
    updateUIValues();
  }

  function updateUIValues() {
    for (let i = 0; i < 4; i++) {
      $("s" + i).value = values[i];
      $("v" + i).textContent = Math.round(values[i]);
    }
    $("values").textContent =
      "Sliders: " + values.map((v) => Math.round(v)).join(", ");
  }

  function score(c) {
    return Math.sqrt(
      c.target.reduce((sum, v, i) => sum + (values[i] - v) ** 2, 0) / 4,
    );
  }

  function matchUpdate(dt) {
    let best = 0;
    let min = Infinity;

    for (let i = 0; i < CONSTELLATIONS.length; i++) {
      const d = score(CONSTELLATIONS[i]);
      if (d < min) {
        min = d;
        best = i;
      }
    }

    nearestIndex = best;
    nearestDistance = min;

    // Once the final combined artwork has been visible for ten seconds,
    // clear only the discovery state. Physical and simulated slider values stay put.
    if (lockedIndex >= 0 && lockedSince !== null &&
        elapsed - lockedSince >= ANIMATION_END + RETURN_TO_SEARCH_DELAY) {
      completedIndex = lockedIndex;
      lockedIndex = -1;
      lockedSince = null;
      candidateIndex = -1;
      resetAnimation();
    }

    // The same unchanged slider arrangement must not instantly re-trigger.
    // Moving away from its match zone rearms that constellation.
    if (completedIndex >= 0 && score(CONSTELLATIONS[completedIndex]) > MATCH_EXIT) {
      completedIndex = -1;
    }

    if (lockedIndex >= 0 && score(CONSTELLATIONS[lockedIndex]) > MATCH_EXIT) {
      lockedIndex = -1;
      lockedSince = null;
      resetAnimation();
    }

    if (lockedIndex < 0) {
      if (min < MATCH_ENTER && best !== completedIndex) {
        if (candidateIndex !== best) {
          candidateIndex = best;
          candidateSince = elapsed;
        }
        if (elapsed - candidateSince >= MATCH_HOLD) {
          lockedIndex = best;
          lockedSince = elapsed;
          candidateIndex = -1;
          resetAnimation();
          discoveryChime();
        }
      } else candidateIndex = -1;
    }

    reveal = lerp(reveal, lockedIndex >= 0 ? 1 : 0, 1 - Math.exp(-dt * 2.4));
    updateAnimation();
    updateStory();
  }

  let storyKey = "";
  function updateStory() {
    const c = lockedIndex >= 0 ? CONSTELLATIONS[lockedIndex] : null;
    const pair = c ? PAIRS[c.name] : null;
    const combined = pair && animation.combined >= 0.5;
    const second = pair && animation.second >= 0.5 && !combined;
    const key = c ? `${c.name}:${combined ? "combined" : second ? "second" : "first"}` : "searching";
    if (key !== storyKey) {
      storyKey = key;
      const text = combined ? pair.combinedStory : second ? pair.secondStory
        : c ? [c.myth, c.name, c.story]
        : ["The night sky", "Searching the stars", "Move the four stars to discover a constellation hidden in the sky."];
      $("storyEyebrow").textContent = text[0];
      $("storyName").textContent = text[1];
      $("storyText").textContent = text[2];
    }
    $("matchStatus").textContent = c
      ? combined ? "Two interpretations, one sky"
        : second ? "Exploring another sky tradition" : "Constellation discovered"
      : `Nearest: ${CONSTELLATIONS[nearestIndex].name} · ${Math.round(nearestDistance)} away`;
  }

  const sliderHost = $("sliders");
  
  for (let i = 0; i < 4; i++) {
    const row = document.createElement("div");
    row.className = "sliderRow";
    row.innerHTML = `<div class="sliderHeader"><label for="s${i}">Star ${i + 1}</label><output id="v${i}">50</output></div><input id="s${i}" type="range" min="0" max="100" value="50">`;
    sliderHost.appendChild(row);
    row.querySelector("input").addEventListener("input", (e) => {
      if (source !== "simulation") return;
      values[i] = Number(e.target.value);
      updateUIValues();
    });
  }

  const presetSelect = $("preset"),
    empty = document.createElement("option");
  empty.textContent = "Choose a constellation to test";
  empty.value = "";
  presetSelect.appendChild(empty);
  CONSTELLATIONS.forEach((c, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = `${i + 1}. ${c.name}`;
    presetSelect.appendChild(opt);
  });
  presetSelect.addEventListener("change", () => {
    if (source !== "simulation" || presetSelect.value === "") return;
    artworkCalibration = false;
    apply(CONSTELLATIONS[Number(presetSelect.value)].target);
  });
  function randomize() {
    if (source === "simulation") apply(values.map(() => Math.round(rand(6, 94))));
  }
  $("random").onclick = randomize;
  $("nearest").onclick = () => {
    if (source !== "simulation") return;
    apply(CONSTELLATIONS[nearestIndex].target);
    presetSelect.value = String(nearestIndex);
  };
  const skyStars = Array.from({ length: 650 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: rand(0.25, 1.15),
    p: rand(0, TAU),
    speed: rand(0.15, 0.65),
    brightness: rand(0.25, 0.85),
  }));
  const overlayStars = Array.from({ length: 450 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: rand(0.2, 0.85),
    p: rand(0, TAU),
    speed: rand(0.12, 0.5),
    brightness: rand(0.15, 0.55),
  }));
  const wisps = Array.from({ length: 65 }, () => ({
    x: rand(0.04, 0.73),
    y: rand(0.1, 0.92),
    r: rand(10, 45),
    phase: rand(0, TAU),
  }));
  function glowStar(x, y, r, color = "#dff6ff", a = 1) {
    if (a <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = a;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 7);
    halo.addColorStop(0, "rgba(220,247,255,.75)");
    halo.addColorStop(0.28, "rgba(135,199,255,.18)");
    halo.addColorStop(1, "rgba(98,157,255,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 7, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = r * 2.5;
    ctx.shadowColor = color;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function background() {
    ctx.fillStyle = "#030713";
    ctx.fillRect(0, 0, W, H);
    const neb = ctx.createRadialGradient(
      W * 0.37,
      H * 0.46,
      0,
      W * 0.37,
      H * 0.46,
      W * 0.58,
    );
    neb.addColorStop(0, "#0a1024");
    neb.addColorStop(0.44, "#050917");
    neb.addColorStop(1, "#010309");
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const q of wisps) {
      const x = q.x * W + Math.sin(elapsed * 0.06 + q.phase) * W * 0.008,
        y = q.y * H,
        g = ctx.createRadialGradient(x, y, 0, x, y, q.r * 2.6);
      g.addColorStop(0, "rgba(66,80,180,.055)");
      g.addColorStop(1, "rgba(66,80,180,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - q.r * 3, y - q.r * 3, q.r * 6, q.r * 6);
    }
    ctx.restore();
    for (const s of skyStars) {
      const twinkle = 0.75 + 0.25 * Math.sin(elapsed * s.speed + s.p);
      ctx.globalAlpha = s.brightness * twinkle;
      ctx.fillStyle = "#dce7ff";
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function anchorPositions() {
    return renderValues.map((v, i) =>
      mapSkyPoint(STAR_X[i], lerp(TOP_Y, BOTTOM_Y, clamp(v, 0, 100) / 100)),
    );
  }
  function projectPairedPoint(p, svgAnchors) {
    const b=getSkyBounds(), xs=svgAnchors.map(a=>a.x);
    const i=p.x<xs[1]?0:p.x<xs[2]?1:2;
    const t=(p.x-xs[i])/(xs[i+1]-xs[i]);
    const nx=lerp(STAR_X[i],STAR_X[i+1],t);
    const anchors=anchorPositions();
    const originalY=b.top+p.y/SVG_HEIGHT*b.height;
    const svgY0=b.top+svgAnchors[i].y/SVG_HEIGHT*b.height;
    const svgY1=b.top+svgAnchors[i+1].y/SVG_HEIGHT*b.height;
    const shift=lerp(anchors[i].y-svgY0,anchors[i+1].y-svgY1,t);
    return {x:b.left+nx*b.width,y:originalY+shift};
  }
  const projectBearPoint = (p) => projectPairedPoint(p, BEAR_ANCHORS);
  function drawSvgStars(points, alpha, color, projector = projectBearPoint) {
    if (alpha < 0.005) return;
    for (const [x, y] of points) {
      const p = projector({ x, y });
      glowStar(p.x, p.y, 2.5, color, alpha);
    }
  }
  function drawTracedLines(segments, alpha, progress, color = "#d5edff", projector = projectBearPoint) {
    if (alpha < 0.005 || progress <= 0) return;
    const total = segments.reduce((sum, s) => sum + s.length, 0);
    let remaining = clamp(progress, 0, 1) * total;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.86 * alpha;
    ctx.lineWidth = Math.max(1.4, getSkyBounds().width / 960);
    for (const seg of segments) {
      if (remaining <= 0) break;
      const f = Math.min(1, remaining / seg.length),
        a = projector(seg.a),
        b = projector(seg.b);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(lerp(a.x, b.x, f), lerp(a.y, b.y, f));
      ctx.stroke();
      remaining -= seg.length;
    }
    ctx.restore();
  }
  function drawOverlayStars(alpha) {
    if (alpha < 0.005) return;
    ctx.save();
    for (const s of overlayStars) {
      ctx.globalAlpha =
        alpha * s.brightness * (0.8 + 0.2 * Math.sin(elapsed * s.speed + s.p));
      ctx.fillStyle = "#e2eaff";
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  function drawIllustration(image, ready, fit, alpha) {
    if (!ready || alpha < 0.005) return;
    const b = getSkyBounds(),
      w = b.width * fit.width,
      h = b.height * fit.height;
    ctx.save();
    ctx.globalAlpha = clamp(alpha * 0.5, 0, 1);
    ctx.translate(
      b.left + b.width / 2 + fit.x * b.width,
      b.top + b.height / 2 + fit.y * b.height,
    );
    ctx.rotate((fit.rotation * Math.PI) / 180);
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function drawPair(pair, alpha) {
    if (alpha < 0.005) return;
    const t = lockedSince === null ? -1 : elapsed - lockedSince;
    const firstExit = 1 - smoothstep((t - TIMES.firstEnd) / TIMING.transition);
    const secondExit = 1 - smoothstep((t - TIMES.combined) / TIMING.clear);
    const finalArtwork = smoothstep((t - TIMES.combinedArtwork) / TIMING.finalArtwork);
    const firstAlpha = Math.max(animation.firstImage * firstExit, finalArtwork);
    const secondAlpha = Math.max(animation.secondImage * secondExit, finalArtwork);
    const { first, second, projector } = pair;
    drawIllustration(first.artwork.image, first.artwork.ready, first.fit, alpha * firstAlpha);
    drawIllustration(second.artwork.image, second.artwork.ready, second.fit, alpha * secondAlpha);
    drawOverlayStars(alpha * Math.max(firstAlpha, secondAlpha));
    drawTracedLines(first.segments, alpha * animation.firstVisible, animation.first, "#b5a5ff", projector);
    drawSvgStars(first.stars, alpha * animation.firstVisible, "#d5edff", projector);
    drawTracedLines(second.segments, alpha * animation.secondVisible, animation.second, "#8fdfff", projector);
    drawSvgStars(second.stars, alpha * animation.secondVisible, "#d5edff", projector);
  }

  // Calibration preview is available only while paused. It shows ONE selected image
  // and never overrides the six-stage constellation animation during playback.
  function drawCalibrationPreview() {
    if (!artworkCalibration || !paused) return;
    const previews = {
      bear: [bearArtwork, bearFit], fisher: [fisherArtwork, fisherFit],
      scorpius: [scorpiusArtwork, scorpiusFit], nanaboujou: [nanaboujouArtwork, nanaboujouFit],
      orion: [orionArtwork, orionFit], slender: [slenderArtwork, slenderFit],
      leo: [leoArtwork, leoFit], panther: [pantherArtwork, pantherFit],
    };
    const item = previews[calibrationTarget];
    if (item) drawIllustration(item[0].image, item[0].ready, item[1], 1);
  }
  function drawAnchors() {
    for (let i = 0; i < 4; i++) {
      const p = mapSkyPoint(
        STAR_X[i],
        lerp(TOP_Y, BOTTOM_Y, clamp(renderValues[i], 0, 100) / 100),
      );
      glowStar(
        p.x,
        p.y,
        4.8 * (1 + 0.12 * Math.sin(elapsed * 2 + i * 1.3)),
        "#f2fbff",
        1,
      );
    }
  }
  function draw() {
    background();
    if (lockedIndex < 0 && nearestIndex !== completedIndex && nearestDistance < 26) {
      const peek = clamp((26 - nearestDistance) / 26, 0, 1) * 0.19 * (1 - reveal);
      // Keep previews subtle; animation remains inactive until a slider match locks.
      drawPair(PAIRS[CONSTELLATIONS[nearestIndex].name], peek);
    }
    if (lockedIndex >= 0) drawPair(PAIRS[CONSTELLATIONS[lockedIndex].name], reveal);
    drawCalibrationPreview();
    drawAnchors();
    if (artworkCalibration) {
      const fit = calibrationFits[calibrationTarget];
      ctx.save();
      ctx.fillStyle = "rgba(3,7,19,.85)";
      ctx.fillRect(12, H - 88, Math.max(0, Math.min(W - 24, 900)), 76);
      ctx.fillStyle = "#f0f5ff";
      ctx.font = "14px monospace";
      ctx.fillText("ART ALIGN: Pause to preview | B/N/S/J/O/L/E/P select | I Exit", 23, H - 65);
      ctx.fillText("Arrows move | +/- width | [/] height | ,/. rotate", 23, H - 45);
      ctx.fillText(calibrationTarget + ": " + JSON.stringify(fit), 23, H - 24);
      ctx.restore();
    }
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!lastFrame) {
      lastFrame = ts;
      fpsStart = ts;
      return;
    }
    const dt = Math.min(0.055, (ts - lastFrame) / 1000);
    lastFrame = ts;
    if (!paused) {
      elapsed += dt;
      for (let i = 0; i < 4; i++)
        renderValues[i] = lerp(renderValues[i], values[i], 1 - Math.exp(-dt * 10));
      matchUpdate(dt);
      updateDrawingSound();
    }
    draw();
    fpsFrames++;
    if (ts - fpsStart >= 1000) {
      fps = Math.round((fpsFrames * 1000) / (ts - fpsStart));
      fpsFrames = 0;
      fpsStart = ts;
      $("hud").textContent =
        `FPS ${fps} · ${source === "arduino" ? "Arduino" : "Simulation"}`;
    }
  }
  apply([35, 35, 35, 35]);
  requestAnimationFrame(frame);
  // ----- SOUND DESIGN -----
  // Ambient drones/twinkles remain unchanged. Discovery briefly ducks only
  // that ambience, while the chime and drawing effects use their own bus.
  let audioCtx = null;
  let master = null;
  let ambientBus = null;
  let effectsBus = null;
  let audioOn = false;
  let ambientTimer = null;
  let strokeBuffer = null;
  // Place swoosh.mp3 in a sounds/ folder beside your HTML and JS files.
  const SWOOSH_URL = "sounds/swoosh.mp3";
  let swooshLoadPromise = null;

  async function loadSwoosh() {
    if (swooshLoadPromise) return swooshLoadPromise;
    swooshLoadPromise = (async () => {
      try {
        const response = await fetch(SWOOSH_URL);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        strokeBuffer = await audioCtx.decodeAudioData(await response.arrayBuffer());
        console.info("Loaded drawing sound:", SWOOSH_URL);
      } catch (error) {
        console.warn("Could not load drawing sound at " + SWOOSH_URL, error);
        swooshLoadPromise = null; // Allow retry on the next audio activation.
      }
    })();
    return swooshLoadPromise;
  }
  let lastDrawingPhase = "";
  let lastStrokeIndex = -1;
  const SOUND = Object.freeze({
    masterVolume: 0.45,
    ambientVolume: 1,
    duckedAmbientVolume: 0.25,
    duckAttack: 0.09,
    duckHold: 1.25,
    duckRelease: 1.5,
    strokeVolume: 0.3, // MP3 swoosh loudness (try 0.3 to 1.0).
    discoveryVolume: 0.075,
  });

  // Inverse of smoothstep: the same easing used by drawTracedLines.
  function inverseSmoothstep(y) {
    let low = 0, high = 1;
    for (let i = 0; i < 18; i++) {
      const mid = (low + high) / 2;
      if (smoothstep(mid) < y) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }

  // Play one MP3 swoosh per SVG line segment. Rate adjusts to stroke length.
  function playStroke(duration, when) {
    if (!audioCtx || !audioOn || !strokeBuffer) return;
    duration = clamp(duration, 0.065, 1.5);
    const source = audioCtx.createBufferSource();
    source.buffer = strokeBuffer;
    // Fit the entire sound to each line, with limits to avoid extreme pitches.
    const playbackRate = clamp(strokeBuffer.duration / duration, 0.65, 2.5);
    source.playbackRate.value = playbackRate;
    const actualDuration = strokeBuffer.duration / playbackRate;
    const envelope = audioCtx.createGain();
    const level = SOUND.strokeVolume;
    const attack = Math.min(0.025, actualDuration * 0.2);
    const release = Math.min(0.08, actualDuration * 0.3);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(level, when + attack);
    envelope.gain.setValueAtTime(level, when + Math.max(attack, actualDuration - release));
    envelope.gain.linearRampToValueAtTime(0, when + actualDuration);
    source.connect(envelope).connect(effectsBus);
    source.start(when);
    source.stop(when + actualDuration + 0.01);
  }

  function updateDrawingSound() {
    if (!audioCtx || !audioOn || lockedIndex < 0 || lockedSince === null) {
      lastDrawingPhase = "";
      lastStrokeIndex = -1;
      return;
    }
    const t = elapsed - lockedSince;
    const first = t >= 0 && t < TIMING.draw;
    const second = t >= TIMES.second && t < TIMES.second + TIMING.draw;
    const phaseKey = first ? `${lockedSince}:first` : second ? `${lockedSince}:second` : "";
    if (phaseKey !== lastDrawingPhase) {
      lastDrawingPhase = phaseKey;
      lastStrokeIndex = -1;
    }
    if (!phaseKey) return;

    const pair = PAIRS[CONSTELLATIONS[lockedIndex].name];
    const segments = first ? pair.first.segments : pair.second.segments;
    const total = segments.reduce((sum, segment) => sum + segment.length, 0);
    if (total <= 0) return;
    const phaseTime = first ? t : t - TIMES.second;
    const progress = smoothstep(phaseTime / TIMING.draw);
    const distanceDrawn = progress * total;
    let cumulative = 0;
    let current = segments.length - 1;
    for (let i = 0; i < segments.length; i++) {
      cumulative += segments[i].length;
      if (distanceDrawn < cumulative) { current = i; break; }
    }
    if (current <= lastStrokeIndex) return;

    // Trigger each newly reached SVG segment, not arbitrary musical beats.
    // Catch up if a slow frame crosses several short segments.
    let startLength = segments.slice(0, Math.max(0, lastStrokeIndex + 1))
      .reduce((sum, segment) => sum + segment.length, 0);
    const now = audioCtx.currentTime;
    for (let i = lastStrokeIndex + 1; i <= current; i++) {
      const endLength = startLength + segments[i].length;
      const startTime = TIMING.draw * inverseSmoothstep(startLength / total);
      const endTime = TIMING.draw * inverseSmoothstep(endLength / total);
      // If the frame is late, play immediately, without scheduling into the past.
      const offset = Math.max(0, startTime - phaseTime);
      playStroke(endTime - startTime, now + offset);
      startLength = endLength;
    }
    lastStrokeIndex = current;
  }

  function tone(freq, when, duration, gain = 0.03, type = "sine", destination = ambientBus) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const env = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(env).connect(destination);
    osc.start(when);
    osc.stop(when + duration + 0.04);
  }

  function twinkle() {
    if (!audioCtx || !audioOn) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const f = notes[Math.floor(Math.random() * notes.length)];
    tone(f, audioCtx.currentTime, rand(1.8, 3.6), 0.008);
    tone(f * 2, audioCtx.currentTime + 0.1, 1.8, 0.002);
  }

  function discoveryChime() {
    if (!audioOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    // Duck the drone and ambient twinkles, then recover smoothly.
    ambientBus.gain.cancelScheduledValues(now);
    ambientBus.gain.setValueAtTime(ambientBus.gain.value, now);
    ambientBus.gain.linearRampToValueAtTime(SOUND.duckedAmbientVolume, now + SOUND.duckAttack);
    ambientBus.gain.setValueAtTime(SOUND.duckedAmbientVolume, now + SOUND.duckHold);
    ambientBus.gain.linearRampToValueAtTime(SOUND.ambientVolume, now + SOUND.duckHold + SOUND.duckRelease);

    // Distinct bell-like attack, a brighter harmonic, and a lingering tail.
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const at = now + i * 0.17;
      const accent = i === 0 ? 1.3 : 1;
      tone(f, at, 2.5, SOUND.discoveryVolume * accent, "sine", effectsBus);
      tone(f * 2.01, at + 0.018, 1.15, SOUND.discoveryVolume * 0.22, "sine", effectsBus);
    });
  }

  async function toggleAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      master = audioCtx.createGain();
      master.gain.value = SOUND.masterVolume;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      master.connect(filter).connect(audioCtx.destination);
      ambientBus = audioCtx.createGain();
      ambientBus.gain.value = SOUND.ambientVolume;
      ambientBus.connect(master);
      effectsBus = audioCtx.createGain();
      effectsBus.gain.value = 1;
      effectsBus.connect(master);

      // Load once; subsequent strokes reuse the decoded MP3 buffer.
      await loadSwoosh();

      // Original ambient drone: unchanged frequencies, detune and gain.
      for (const f of [110, 164.81, 220, 329.63]) {
        for (const detune of [-3, 3]) {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.value = f;
          osc.detune.value = detune;
          gain.gain.value = 0.012;
          osc.connect(gain).connect(ambientBus);
          osc.start();
        }
      }
    }
    if (audioOn) {
      await audioCtx.suspend();
      audioOn = false;
      clearInterval(ambientTimer);
      ambientTimer = null;
      lastDrawingPhase = "";
      lastStrokeIndex = -1;
      $("audio").textContent = "Start ambience (A)";
    } else {
      await audioCtx.resume();
      audioOn = true;
      ambientTimer = setInterval(twinkle, 2300);
      twinkle();
      $("audio").textContent = "Pause ambience (A)";
    }
  }
  $("audio").onclick = toggleAudio;
  // ----- ORIGINAL ARDUINO / WEB SERIAL -----
  let port = null,
    reader = null,
    calibrated = false,
    readActive = false;
  const logs = [];
  function log(msg) {
    logs.push(msg);
    while (logs.length > 6) logs.shift();
    $("serialLog").textContent = logs.join("\n");
  }
  function setSource(mode) {
    source = mode;
    const hardware = mode === "arduino";
    [...sliderHost.querySelectorAll("input")].forEach(
      (x) => (x.disabled = hardware),
    );
    presetSelect.disabled = hardware;
    $("random").disabled = hardware;
    $("nearest").disabled = hardware;
    $("connection").textContent = hardware
      ? "Mode: Arduino USB"
      : "Mode: simulation";
  }
  function serialLine(line) {
    line = line.trim();
    if (!line) return;
    if (line === "READY") {
      calibrated = false;
      $("calibration").textContent = "Arduino ready · click Calibrate";
      log(line);
      return;
    }
    if (line === "CALIBRATING" || line.startsWith("CALIBRATING:")) {
      calibrated = false;
      $("calibration").textContent = "Calibrating — sweep all four sliders";
      log(line);
      return;
    }
    if (line === "CALIBRATION_COMPLETE") {
      calibrated = true;
      $("calibration").textContent = "Calibration complete · live";
      $("calibrate").disabled = false;
      log(line);
      return;
    }
    if (line.startsWith("ERROR:") || line === "CALIBRATION_FAILED") {
      calibrated = false;
      $("calibration").textContent = "Calibration failed — retry";
      $("calibrate").disabled = false;
      log(line);
      return;
    }
    const parts = line.split(",").map((s) => s.trim());
    if (parts.length === 4 && parts.every((s) => /^\d{1,3}$/.test(s))) {
      const next = parts.map(Number);
      if (next.every((v) => v >= 0 && v <= 100) && calibrated) {
        packets++;
        apply(next);
        if (packets % 5 === 0)
          $("packets").textContent = `Packets received: ${packets}`;
      }
    } else log("Unexpected: " + line.slice(0, 80));
  }
  async function connect() {
    if (!("serial" in navigator)) {
      log("Web Serial requires Chrome/Edge on localhost or HTTPS");
      return;
    }
    if (port) {
      log("Already connected");
      return;
    }
    try {
      port = await navigator.serial.requestPort();
      await port.open({ baudRate: 9600 });
      setSource("arduino");
      $("connect").textContent = "Arduino connected";
      $("calibrate").disabled = false;
      $("calibration").textContent = "Click Calibrate when ready";
      const decoder = new TextDecoder();
      reader = port.readable.getReader();
      readActive = true;
      let buffer = "";
      while (readActive) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop();
        if (buffer.length > 512) buffer = "";
        for (const line of lines) serialLine(line);
      }
    } catch (e) {
      log("Serial error: " + e.message);
      console.error(e);
    } finally {
      if (reader) {
        try {
          reader.releaseLock();
        } catch (e) {}
        reader = null;
      }
      if (port) {
        try {
          await port.close();
        } catch (e) {}
        port = null;
      }
      calibrated = false;
      setSource("simulation");
      $("connect").textContent = "Connect Arduino";
      $("calibrate").disabled = true;
    }
  }
  $("connect").onclick = connect;
  $("calibrate").onclick = async () => {
    if (!port || !port.writable) return;
    try {
      const writer = port.writable.getWriter();
      calibrated = false;
      $("calibrate").disabled = true;
      $("calibration").textContent = "Calibrating — move all four sliders";
      try {
        await writer.write(new TextEncoder().encode("C\n"));
      } finally {
        writer.releaseLock();
      }
    } catch (e) {
      log("Calibration command error: " + e.message);
      $("calibrate").disabled = false;
    }
  };
  $("full").onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  function hidePanel() {
    $("panel").classList.toggle("hidden");
  }
  $("hide").onclick = hidePanel;
  $("pause").onclick = () => {
    paused = !paused;
    $("pause").textContent = paused ? "Resume motion" : "Pause motion";
  };
  window.addEventListener("keydown", (e) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return;
    const k = e.key.toLowerCase();
    if (k === "i") {
      artworkCalibration = !artworkCalibration;
      return;
    }
    if (artworkCalibration) {
      if (k === "b") {
        calibrationTarget = "bear";
        return;
      }
      if (k === "n") {
        calibrationTarget = "fisher";
        return;
      }
      if (k === "s") {calibrationTarget="scorpius";return;}
      if (k === "j") {calibrationTarget="nanaboujou";return;}
      if (k === "o") {calibrationTarget="orion";return;}
      if (k === "l") {calibrationTarget="slender";return;}
      if (k === "e") {calibrationTarget="leo";return;}
      if (k === "p") {calibrationTarget="panther";return;}
      const fit = calibrationFits[calibrationTarget],
        step = e.shiftKey ? 0.001 : 0.005,
        adjust = {
          arrowleft: () => (fit.x -= step),
          arrowright: () => (fit.x += step),
          arrowup: () => (fit.y -= step),
          arrowdown: () => (fit.y += step),
          "+": () => (fit.width += step),
          "=": () => (fit.width += step),
          "-": () => (fit.width -= step),
          "[": () => (fit.height -= step),
          "]": () => (fit.height += step),
          ",": () => (fit.rotation -= 0.5),
          ".": () => (fit.rotation += 0.5),
          enter: () =>
            console.info(calibrationTarget + " alignment:", JSON.stringify(fit)),
        };
      if (adjust[k]) {
        e.preventDefault();
        adjust[k]();
        fit.width = clamp(fit.width, 0.5, 1.5);
        fit.height = clamp(fit.height, 0.5, 1.5);
        return;
      }
    }
    if ("fharg1234".includes(k)) {
      if (k === "f") $("full").click();
      else if (k === "h") hidePanel();
      else if (k === "a") toggleAudio();
      else if (k === "r") randomize();
      else if (k === "g") $("nearest").click();
      else if ("1234".includes(k) && source === "simulation") {
        presetSelect.value = String(Number(k) - 1);
        apply(CONSTELLATIONS[Number(k) - 1].target);
      }
    }
  });
})();
