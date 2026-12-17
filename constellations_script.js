(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const canvas = $("sky")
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

  // Scorpius and Nanaboujou share the same underlying star field.
  const SCORPIUS_PATH = `M1712.5 294.5L1409 498
    M1409 498L1221.5 510.5L933 620L680.5 875L500.5 870L334.5 769L202 560L367 360
    M1409 498L1712.5 456.5
    M1409 498L1617 614`;
  const NANABOUJOU_PATH = `M933 620L1221.5 510.5L1409 498L1712 456.5
    M1618 614L1712 456.5L1708.5 298.5`;
  // Left-to-right physical stars; their horizontal positions stay fixed.
  const SCORPIUS_ANCHORS = [
    { x: 203, y: 560 }, { x: 681, y: 875 },
    { x: 1222.5, y: 510.5 }, { x: 1712, y: 456.5 },
  ];
  const SCORPIUS_TARGETS = SCORPIUS_ANCHORS.map((p) =>
    Math.round(100 * (1 - p.y / SVG_HEIGHT - TOP_Y) / (BOTTOM_Y - TOP_Y)),
  );
  const SCORPIUS_STARS = [
    [1709, 298], [1410, 498], [934, 620], [1617, 614],
    [335, 769], [366, 361], [500.5, 870],
  ];
  const NANABOUJOU_STARS = [
    [1709, 298], [1410, 498], [934, 620], [1618, 613], [1653, 556],
  ];

  // Traced 1920 x 1067 SVGs. Four large stars are the physical slider anchors.
  const ORION_PATH = `M970 475.5L1207.5 327.5L1219.5 372L1244.5 472L1224.5 508.5
    M970 475.5L1018.5 686
    M970 475.5L847 413L742.5 550.5
    M742.5 550.5L661.5 512.5L531 413L516.5 225
    M661.5 512.5L553.5 380L568 178
    M742.5 550.5L977.5 763
    M977.5 763L1041 1010L1256.5 847L1018.5 686
    M977.5 763L1002 728L1018.5 686
    M1207.5 327L1173.5 276L1124 256.5`;
  const FIRST_SLENDER_ONE_PATH = `M651 503L742.5 552.5
    M651 503L618.5 556L563 523L613 446.5L679.5 467.5L651 503Z
    M742.5 552.5L977.5 763
    M742.5 552.5L845.5 393.5
    M742.5 552.5L971.5 463.5
    M742.5 552.5L1018.5 686.5
    M977.5 763L1002 728L1018.5 686L1108.5 717.5L1253.5 846
    M977.5 763L1084 862L1048.5 1019.5
    M1072.5 143.5L1224 311.5L1234.5 356L1261 461.5`;
  const ORION_ANCHORS = [
    { x: 241, y: 737 }, { x: 743, y: 552 },
    { x: 1254, y: 846 }, { x: 1679, y: 459 },
  ];
  const ORION_TARGETS = ORION_ANCHORS.map(p =>
    Math.round(100 * (1 - p.y / SVG_HEIGHT - TOP_Y) / (BOTTOM_Y - TOP_Y))
  );
  const ORION_STARS = [
    [568,178], [516,225], [554,379], [531,413], [661,512],
    [847,414], [970,476], [978,763], [1002,728], [1019,686],
    [1041,1010], [1124,257], [1173,276], [1207,327],
    [1218,371], [1224,508], [1244,472],
  ];
  const FIRST_SLENDER_ONE_STARS = [
    [613,447], [564,524], [619,556], [651,503], [680,467],
    [845,395], [970,464], [978,763], [1002,728], [1019,686],
    [1048,1020], [1073,144], [1223,312], [1234,356], [1261,462],
  ];
  const orionSegments = svgSegments(ORION_PATH);
  const firstSlenderOneSegments = svgSegments(FIRST_SLENDER_ONE_PATH);

  const scorpiusSegments = svgSegments(SCORPIUS_PATH);
  const nanaboujouSegments = svgSegments(NANABOUJOU_PATH);
  const bearSegments = svgSegments(GREAT_BEAR_PATH);
  const fisherSegments = svgSegments(FISHER_PATH);

  const CONSTELLATIONS = [
    {
      name: "Cassiopeia",
      myth: "Queen of the Sky",
      story: "Cassiopeia was a queen in Greek mythology, remembered for her pride. Her five bright stars trace a familiar W-shaped crown.",
      target: [72, 23, 75, 25],
      extras: [[0.72, 0.66]],
      lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
      hue: "#dca8fa",
    },
    {
      name: "Orion",
      myth: "The Hunter",
      story: "Orion is the great hunter of Greek myth. Three stars form his famous belt, framed by bright stars marking his shoulders and feet.",
      target: ORION_TARGETS,
      extras: [[0.36, 0.5], [0.42, 0.52], [0.48, 0.54], [0.22, 0.18]],
      lines: [[0, 7], [7, 2], [2, 3], [3, 1], [1, 0], [4, 5], [5, 6]],
      hue: "#89caff",
    },
    {
      name: "Cygnus",
      myth: "The Swan",
      story: "Cygnus is the swan soaring across the Milky Way. Its bright stars form the Northern Cross, a striking landmark in the summer sky.",
      target: [46, 56, 47, 54],
      extras: [[0.36, 0.22], [0.36, 0.79], [0.36, 0.51]],
      lines: [[0, 6], [1, 6], [6, 2], [2, 3], [4, 6], [6, 5]],
      hue: "#a7f8e7",
    },
    {
      name: "Leo",
      myth: "The Lion",
      story: "Leo represents the mighty lion of ancient stories, often associated with the Nemean Lion. Its curved sickle of stars outlines the lion’s head.",
      target: [81, 43, 24, 67],
      extras: [[0.2, 0.27], [0.39, 0.24], [0.56, 0.6]],
      lines: [[0, 1], [1, 4], [4, 5], [5, 2], [2, 6], [6, 3], [3, 1]],
      hue: "#f5ca97",
    },
    {
      name: "Scorpius",
      myth: "The Scorpion",
      story: "Scorpius winds across the sky with a hooked tail. In Greek mythology, a scorpion is linked to the fate of Orion the hunter.",
      target: SCORPIUS_TARGETS,
      extras: [[0.7, 0.72], [0.74, 0.56], [0.67, 0.43]],
      lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
      hue: "#ff9bb5",
    },
    {
      name: "Ursa Major",
      myth: "The Great Bear",
      story: "The Great Bear is the full Ursa Major constellation. Its stars have been connected into different figures and stories across cultures.",
      target: URSA_TARGETS,
      extras: [[0.3391, 0.6022], [0.6775, 0.4262], [0.4551, 0.3421]],
      lines: [],
      hue: "#a5c7ff",
    },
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

  // Seconds. Each drawing completes before its corresponding illustration appears.
  const BEAR_DRAW_DURATION = 5;
  const BEAR_IMAGE_DELAY = 0.5;
  const BEAR_IMAGE_FADE = 2;
  const BEAR_HOLD = 3;
  const TRANSITION_DURATION = 2;
  const FISHER_DRAW_DURATION = 5;
  const FISHER_IMAGE_DELAY = 0.5;
  const FISHER_IMAGE_FADE = 2;
  const FISHER_HOLD = 3;
  const COMBINED_FADE_DURATION = 3;
  const LINE_DRAW_DURATION = 3;

  const bearImageStart = BEAR_DRAW_DURATION + BEAR_IMAGE_DELAY;
  const bearEnd = bearImageStart + BEAR_IMAGE_FADE + BEAR_HOLD;
  const fisherStart = bearEnd + TRANSITION_DURATION;
  const fisherImageStart = fisherStart + FISHER_DRAW_DURATION + FISHER_IMAGE_DELAY;
  const combinedStart = fisherImageStart + FISHER_IMAGE_FADE + FISHER_HOLD;

  // IMPORTANT: Transparent PNGs should ideally retain the same full-frame canvas as the original composite.
  const scorpiusArtwork = new Image();
  const nanaboujouArtwork = new Image();
  let scorpiusArtworkReady = false;
  let nanaboujouArtworkReady = false;
  scorpiusArtwork.onload = () => (scorpiusArtworkReady = true);
  nanaboujouArtwork.onload = () => (nanaboujouArtworkReady = true);
  scorpiusArtwork.onerror = () => console.warn("Missing images/scropius.png");
  nanaboujouArtwork.onerror = () => console.warn("Missing images/nanaboujou.png");
  scorpiusArtwork.src = "images/scropius.png";
  nanaboujouArtwork.src = "images/nanaboujou.png";

  const bearArtwork = new Image();
  const fisherArtwork = new Image();

  let bearArtworkReady = false;
  let fisherArtworkReady = false;

  bearArtwork.onload = () => (bearArtworkReady = true);
  fisherArtwork.onload = () => (fisherArtworkReady = true);
  bearArtwork.onerror = () => console.warn("Missing images/the-great-bear.png");
  fisherArtwork.onerror = () => console.warn("Missing images/fisher.png");

  bearArtwork.src = "images/the-great-bear.png";
  fisherArtwork.src = "images/fisher.png";

  // Both new illustrations are transparent 16:9 images.
  const scorpiusFit = { x: 0, y: 0, width: 1, height: 1, rotation: 0 };
  const nanaboujouFit = { x: 0, y: 0, width: 1, height: 1, rotation: 0 };
  const bearFit = { x: 0.03, y: 0.055, width: 0.889, height: 0.775, rotation: 0 };
  const fisherFit = { x: -0.01, y: 0.01, width: 0.97, height: 0.85, rotation: 0 };

  let artworkCalibration = false;
  let calibrationTarget = "bear";
  const calibrationFits = { bear: bearFit, fisher: fisherFit,
    scorpius: scorpiusFit, nanaboujou: nanaboujouFit };
  let bearProgress = 0;
  let  fisherMorph = 0;
  let bearImageProgress = 0;
  let fisherImageProgress = 0;
  let combinedProgress = 0;
  let bearVisibility = 0;
  let fisherVisibility = 0;

  // Reuse the established draw -> artwork -> transition -> draw -> artwork -> combined timing.
  const scorpionImageStart = BEAR_DRAW_DURATION + BEAR_IMAGE_DELAY;
  const scorpionEnd = scorpionImageStart + BEAR_IMAGE_FADE + BEAR_HOLD;
  const nanaboujouStart = scorpionEnd + TRANSITION_DURATION;
  const nanaboujouImageStart = nanaboujouStart + FISHER_DRAW_DURATION + FISHER_IMAGE_DELAY;
  const scorpionCombinedStart = nanaboujouImageStart + FISHER_IMAGE_FADE + FISHER_HOLD;
  let scorpionProgress = 0;
  let nanaboujouProgress = 0;
  let scorpionImageProgress = 0;
  let nanaboujouImageProgress = 0;
  let scorpionCombinedProgress = 0;
  let scorpionVisibility = 0;
  let nanaboujouVisibility = 0;

  function resetScorpius() {
    scorpionProgress = nanaboujouProgress = 0;
    scorpionImageProgress = nanaboujouImageProgress = 0;
    scorpionCombinedProgress = 0;
    scorpionVisibility = nanaboujouVisibility = 0;
  }

  function updateScorpiusAnimation() {
    if (lockedIndex < 0 || CONSTELLATIONS[lockedIndex].name !== "Scorpius" || lockedSince === null) {
      resetScorpius();
      return;
    }
    const t = elapsed - lockedSince;
    scorpionProgress = smoothstep(t / BEAR_DRAW_DURATION);
    scorpionImageProgress = smoothstep((t - scorpionImageStart) / BEAR_IMAGE_FADE);
    const exit = 1 - smoothstep((t - scorpionEnd) / TRANSITION_DURATION);
    nanaboujouProgress = smoothstep((t - nanaboujouStart) / FISHER_DRAW_DURATION);
    nanaboujouImageProgress = smoothstep((t - nanaboujouImageStart) / FISHER_IMAGE_FADE);
    scorpionCombinedProgress = smoothstep((t - scorpionCombinedStart) / COMBINED_FADE_DURATION);
    scorpionVisibility = Math.max(scorpionProgress * exit, scorpionCombinedProgress);
    nanaboujouVisibility = Math.max(nanaboujouProgress, scorpionCombinedProgress);
  }

  // Artwork will be added later. For now, both traced constellations animate.
  const ORION_DRAW_DURATION = 5;
  const ORION_HOLD = 3;
  const ORION_TRANSITION_DURATION = 2;
  const FIRST_SLENDER_DRAW_DURATION = 5;
  const orionSecondStart = ORION_DRAW_DURATION + ORION_HOLD + ORION_TRANSITION_DURATION;
  let orionProgress = 0, firstSlenderProgress = 0;
  let orionVisibility = 0, firstSlenderVisibility = 0;
  function resetOrion() {
    orionProgress = firstSlenderProgress = 0;
    orionVisibility = firstSlenderVisibility = 0;
  }
  function updateOrionAnimation() {
    if (lockedIndex < 0 || CONSTELLATIONS[lockedIndex].name !== "Orion" || lockedSince === null) {
      resetOrion();
      return;
    }
    const t = elapsed - lockedSince;
    orionProgress = smoothstep(t / ORION_DRAW_DURATION);
    firstSlenderProgress = smoothstep((t - orionSecondStart) / FIRST_SLENDER_DRAW_DURATION);
    const exit = 1 - smoothstep((t - ORION_DRAW_DURATION - ORION_HOLD) / ORION_TRANSITION_DURATION);
    orionVisibility = orionProgress * exit;
    firstSlenderVisibility = firstSlenderProgress;
  }

  const MATCH_ENTER = 9.5;
  const MATCH_EXIT = 15;
  const MATCH_HOLD = 0.7;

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

  function resetUrsa() {
    bearProgress = 0;
    fisherMorph = 0;
    bearImageProgress = 0;
    fisherImageProgress = 0;
    combinedProgress = 0;
    bearVisibility = 0;
    fisherVisibility = 0;
  }

  function updateUrsaAnimation() {
    if (
      lockedIndex < 0 ||
      CONSTELLATIONS[lockedIndex].name !== "Ursa Major" ||
      lockedSince === null
    ) {
      resetUrsa();
      return;
    }

    const t = elapsed - lockedSince;
    bearProgress = smoothstep(t / BEAR_DRAW_DURATION);
    bearImageProgress = smoothstep((t - bearImageStart) / BEAR_IMAGE_FADE);
    
    const bearExit = 1 - smoothstep((t - bearEnd) / TRANSITION_DURATION);
    fisherMorph = smoothstep((t - fisherStart) / FISHER_DRAW_DURATION);
    fisherImageProgress = smoothstep((t - fisherImageStart) / FISHER_IMAGE_FADE);
    combinedProgress = smoothstep((t - combinedStart) / COMBINED_FADE_DURATION);
    bearVisibility = Math.max(bearProgress * bearExit, combinedProgress);
    fisherVisibility = Math.max(fisherMorph, combinedProgress);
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

    if (lockedIndex >= 0 && score(CONSTELLATIONS[lockedIndex]) > MATCH_EXIT) {
      lockedIndex = -1;
      lockedSince = null;
      resetUrsa();
      resetScorpius();
      resetOrion();
    }

    if (lockedIndex < 0) {
      if (min < MATCH_ENTER) {
        if (candidateIndex !== best) {
          candidateIndex = best;
          candidateSince = elapsed;
        }
        if (elapsed - candidateSince >= MATCH_HOLD) {
          lockedIndex = best;
          lockedSince = elapsed;
          candidateIndex = -1;
          resetUrsa();
          resetScorpius();
          resetOrion();
          discoveryChime();
        }
      } else candidateIndex = -1;
    }

    reveal = lerp(reveal, lockedIndex >= 0 ? 1 : 0, 1 - Math.exp(-dt * 2.4));
    updateUrsaAnimation();
    updateScorpiusAnimation();
    updateOrionAnimation();
    updateStory();
  }

  let storyKey = "";
  let storyIndex = -2;
  
  function updateStory() {
    const isUrsa = lockedIndex >= 0 && CONSTELLATIONS[lockedIndex].name === "Ursa Major";
    const showingCombined = isUrsa && combinedProgress >= 0.5;
    const showingFisher = isUrsa && fisherMorph >= 0.5 && !showingCombined;
    
    const isScorpius = lockedIndex >= 0 && CONSTELLATIONS[lockedIndex].name === "Scorpius";
    const showingScorpionCombined = isScorpius && scorpionCombinedProgress >= 0.5;
    const showingNanaboujou = isScorpius && nanaboujouProgress >= 0.5 && !showingScorpionCombined;
    const isOrion = lockedIndex >= 0 && CONSTELLATIONS[lockedIndex].name === "Orion";
    const showingFirstSlender = isOrion && firstSlenderProgress >= 0.5;
    let nextKey;
    
    if (showingFirstSlender) nextKey = "first-slender-one";
    else if (showingScorpionCombined) nextKey = "scorpion-combined";
    else if (showingNanaboujou) nextKey = "nanaboujou";
    else if (showingCombined) nextKey = "combined";
    else if (showingFisher) nextKey = "fisher";
    else if (lockedIndex >= 0) nextKey = "constellation-" + lockedIndex;
    else if (reveal > 0.07) nextKey = "constellation-" + storyIndex;
    else nextKey = "searching";
    
    if (nextKey !== storyKey) {
      storyKey = nextKey;
      if (showingFirstSlender) {
        $("storyEyebrow").textContent = "Diné (Navajo) sky tradition";
        $("storyName").textContent = "Átsé Ets’ózí (First Slender One)";
        $("storyText").textContent = "In Diné astronomy, First Slender One is associated with protection and appears in the region of the sky known as Orion.";
      } else if (showingScorpionCombined) {
        $("storyEyebrow").textContent = "One sky, different stories";
        $("storyName").textContent = "Scorpius & Nanaboujou";
        $("storyText").textContent = "The same stars can be connected into different figures, including Scorpius and Nanaboujou.";
      } else if (showingNanaboujou) {
        $("storyEyebrow").textContent = "Another sky interpretation";
        $("storyName").textContent = "Nanaboujou";
        $("storyText").textContent = "These stars can also be traced as Nanaboujou, shown here with a bow.";
      } else if (showingCombined) {
        $("storyEyebrow").textContent = "One sky, different stories";
        $("storyName").textContent = "The Great Bear & The Fisher";
        $("storyText").textContent = "The same stars can hold different meanings. The Great Bear and the Ojibwe Fisher reveal two interpretations of the same night sky.";
      } else if (showingFisher) {
        $("storyEyebrow").textContent = "Ojibwe sky tradition";
        $("storyName").textContent = "The Fisher";
        $("storyText").textContent = "In this Ojibwe interpretation, the stars of the Great Bear form the Fisher, an animal whose story is connected to the changing seasons.";
      } else if (lockedIndex >= 0) {
        const c = CONSTELLATIONS[lockedIndex];
        $("storyEyebrow").textContent = c.myth;
        $("storyName").textContent = c.name;
        $("storyText").textContent = c.story;
      } else if (reveal > 0.07 && storyIndex >= 0) {
        const c = CONSTELLATIONS[storyIndex];
        $("storyEyebrow").textContent = c.myth;
        $("storyName").textContent = c.name;
        $("storyText").textContent = c.story;
      } else {
        $("storyEyebrow").textContent = "The night sky";
        $("storyName").textContent = "Searching the stars";
        $("storyText").textContent = "Move the four stars to discover a constellation hidden in the sky.";
      }
    }

    $("matchStatus").textContent =
      lockedIndex >= 0
        ? showingScorpionCombined || showingCombined
          ? "Two interpretations, one sky"
          : showingFirstSlender || showingNanaboujou || showingFisher
            ? "Exploring another sky tradition"
            : "Constellation discovered"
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
  function starPositions(c) {
    return [
      ...anchorPositions().map((p) => ({ ...p, physical: true })),
      ...c.extras.map((p) => ({ ...mapSkyPoint(p[0], p[1]), physical: false })),
    ];
  }
  function drawPatternLines(stars, lines, alpha, hue, progress = 1) {
    if (alpha < 0.005) return;
    ctx.save();
    ctx.lineCap = "round";
    for (const [a, b] of lines) {
      if (!stars[a] || !stars[b]) continue;
      const s = stars[a],
        t = stars[b],
        endX = lerp(s.x, t.x, clamp(progress, 0, 1)),
        endY = lerp(s.y, t.y, clamp(progress, 0, 1));
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = hue;
      ctx.globalAlpha = 0.15 * alpha;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = "#d5edff";
      ctx.globalAlpha = 0.65 * alpha;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawPatternStars(stars, start, end, alpha, hue) {
    for (let i = start; i < end; i++)
      if (stars[i]) glowStar(stars[i].x, stars[i].y, 3, hue, alpha);
  }
  function drawConstellation(c, alpha, progress = 1) {
    if (alpha < 0.005) return;
    const stars = starPositions(c);
    drawPatternLines(stars, c.lines, alpha, c.hue, progress);
    drawPatternStars(stars, 4, stars.length, alpha, c.hue);
  }
  function projectOrionPoint(p) {
    const b = getSkyBounds();
    const xs = ORION_ANCHORS.map(a => a.x);
    const i = p.x < xs[1] ? 0 : p.x < xs[2] ? 1 : 2;
    const t = (p.x - xs[i]) / (xs[i + 1] - xs[i]);
    const nx = lerp(STAR_X[i], STAR_X[i + 1], t);
    const anchors = anchorPositions();
    const originalY = b.top + p.y / SVG_HEIGHT * b.height;
    const svgY0 = b.top + ORION_ANCHORS[i].y / SVG_HEIGHT * b.height;
    const svgY1 = b.top + ORION_ANCHORS[i + 1].y / SVG_HEIGHT * b.height;
    const shift = lerp(anchors[i].y - svgY0, anchors[i + 1].y - svgY1, t);
    return { x: b.left + nx * b.width, y: originalY + shift };
  }

  function projectScorpiusPoint(p) {
    const b = getSkyBounds();
    const xs = SCORPIUS_ANCHORS.map((a) => a.x);
    const i = p.x < xs[1] ? 0 : p.x < xs[2] ? 1 : 2;
    const t = (p.x - xs[i]) / (xs[i + 1] - xs[i]);
    const nx = lerp(STAR_X[i], STAR_X[i + 1], t);
    const anchors = anchorPositions();
    const originalY = b.top + p.y / SVG_HEIGHT * b.height;
    const svgY0 = b.top + SCORPIUS_ANCHORS[i].y / SVG_HEIGHT * b.height;
    const svgY1 = b.top + SCORPIUS_ANCHORS[i + 1].y / SVG_HEIGHT * b.height;
    const shift = lerp(anchors[i].y - svgY0, anchors[i + 1].y - svgY1, t);
    return { x: b.left + nx * b.width, y: originalY + shift };
  }

  function projectBearPoint(p) {
    const b = getSkyBounds(),
      xs = BEAR_ANCHORS.map((a) => a.x),
      i = p.x < xs[1] ? 0 : p.x < xs[2] ? 1 : 2,
      t = (p.x - xs[i]) / (xs[i + 1] - xs[i]),
      nx = lerp(STAR_X[i], STAR_X[i + 1], t),
      originalY = b.top + (p.y / SVG_HEIGHT) * b.height,
      anchors = anchorPositions(),
      svgY = BEAR_ANCHORS.map((a) => b.top + (a.y / SVG_HEIGHT) * b.height),
      shift = lerp(anchors[i].y - svgY[i], anchors[i + 1].y - svgY[i + 1], t);
    return { x: b.left + nx * b.width, y: originalY + shift };
  }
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
  function drawOrion(alpha) {
    if (alpha < 0.005) return;
    drawTracedLines(orionSegments, alpha * orionVisibility, orionProgress,
      "#b5a5ff", projectOrionPoint);
    drawSvgStars(ORION_STARS, alpha * orionVisibility, "#d5edff", projectOrionPoint);
    drawTracedLines(firstSlenderOneSegments, alpha * firstSlenderVisibility,
      firstSlenderProgress, "#8fdfff", projectOrionPoint);
    drawSvgStars(FIRST_SLENDER_ONE_STARS, alpha * firstSlenderVisibility,
      "#d5edff", projectOrionPoint);
  }

  function drawScorpius(alpha) {
    if (alpha < 0.005) return;
    const t = lockedSince === null ? -1 : elapsed - lockedSince;
    const exit = 1 - smoothstep((t - scorpionEnd) / TRANSITION_DURATION);
    const scorpionAlpha = Math.max(scorpionImageProgress * exit, scorpionCombinedProgress);
    const nanaboujouAlpha = Math.max(nanaboujouImageProgress, scorpionCombinedProgress);
    drawIllustration(scorpiusArtwork, scorpiusArtworkReady, scorpiusFit,
      alpha * (artworkCalibration ? 1 : scorpionAlpha));
    drawIllustration(nanaboujouArtwork, nanaboujouArtworkReady, nanaboujouFit,
      alpha * (artworkCalibration ? 1 : nanaboujouAlpha));
    drawOverlayStars(alpha * (artworkCalibration ? 1 : Math.max(scorpionAlpha, nanaboujouAlpha)));
    drawTracedLines(scorpiusSegments, alpha * scorpionVisibility, scorpionProgress,
      "#b5a5ff", projectScorpiusPoint);
    drawSvgStars(SCORPIUS_STARS, alpha * scorpionVisibility, "#d5edff", projectScorpiusPoint);
    drawTracedLines(nanaboujouSegments, alpha * nanaboujouVisibility, nanaboujouProgress,
      "#8fdfff", projectScorpiusPoint);
    drawSvgStars(NANABOUJOU_STARS, alpha * nanaboujouVisibility, "#d5edff", projectScorpiusPoint);
  }

  function drawUrsaMajor(c, alpha) {
    if (alpha < 0.005) return;
    const t = lockedSince === null ? -1 : elapsed - lockedSince;
    const bearExit = 1 - smoothstep((t - bearEnd) / TRANSITION_DURATION);
    const bearImageAlpha = Math.max(bearImageProgress * bearExit, combinedProgress);
    const fisherImageAlpha = Math.max(fisherImageProgress, combinedProgress);
    // Illustrations behind both constellation tracings; calibration forces both images visible.
    drawIllustration(
      bearArtwork,
      bearArtworkReady,
      bearFit,
      alpha * (artworkCalibration ? 1 : bearImageAlpha),
    );
    drawIllustration(
      fisherArtwork,
      fisherArtworkReady,
      fisherFit,
      alpha * (artworkCalibration ? 1 : fisherImageAlpha),
    );
    drawOverlayStars(
      alpha * (artworkCalibration ? 1 : Math.max(bearImageAlpha, fisherImageAlpha)),
    );
    drawTracedLines(bearSegments, alpha * bearVisibility, bearProgress, "#b5a5ff");
    drawSvgStars(BEAR_STARS, alpha * bearVisibility, "#d5edff");
    drawTracedLines(
      fisherSegments,
      alpha * fisherVisibility,
      fisherMorph,
      "#8fdfff",
    );
    drawSvgStars(FISHER_STARS, alpha * fisherVisibility, "#d5edff");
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
    if (lockedIndex < 0 && nearestDistance < 26) {
      const peek = clamp((26 - nearestDistance) / 26, 0, 1) * 0.19 * (1 - reveal);
      if (CONSTELLATIONS[nearestIndex].name === "Orion")
        drawOrion(peek);
      else if (CONSTELLATIONS[nearestIndex].name === "Scorpius")
        drawScorpius(peek);
      else if (CONSTELLATIONS[nearestIndex].name === "Ursa Major")
        drawUrsaMajor(CONSTELLATIONS[nearestIndex], peek);
      else drawConstellation(CONSTELLATIONS[nearestIndex], peek, 1);
    }
    if (lockedIndex >= 0) {
      const c = CONSTELLATIONS[lockedIndex],
        progress = clamp((elapsed - lockedSince) / LINE_DRAW_DURATION, 0, 1);
      if (c.name === "Orion") drawOrion(reveal);
      else if (c.name === "Scorpius") drawScorpius(reveal);
      else if (c.name === "Ursa Major") drawUrsaMajor(c, reveal);
      else drawConstellation(c, reveal, progress);
    } else if (reveal > 0.01 && storyIndex >= 0)
      drawConstellation(CONSTELLATIONS[storyIndex], reveal, 1);
    drawAnchors();
    if (artworkCalibration) {
      const fit = calibrationFits[calibrationTarget];
      ctx.save();
      ctx.fillStyle = "rgba(3,7,19,.85)";
      ctx.fillRect(12, H - 88, Math.max(0, Math.min(W - 24, 900)), 76);
      ctx.fillStyle = "#f0f5ff";
      ctx.font = "14px monospace";
      ctx.fillText("ART ALIGN: B Bear | N Fisher | S Scorpius | J Nanaboujou | I Exit", 23, H - 65);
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
  // ----- ORIGINAL CELESTIAL AMBIENCE -----
  let audioCtx = null,
    master = null,
    audioOn = false,
    ambientTimer = null,
    swooshOsc = null,
    swooshGain = null,
    swooshFilter = null;
  function updateDrawingSound() {
    if (!audioCtx || !swooshGain || !audioOn) return;
    const scorpius = lockedIndex >= 0 && CONSTELLATIONS[lockedIndex].name === "Scorpius";
    const ursa = lockedIndex >= 0 && CONSTELLATIONS[lockedIndex].name === "Ursa Major";
    const t = ursa && lockedSince !== null ? elapsed - lockedSince : -1;
    const tScorpius = scorpius && lockedSince !== null ? elapsed - lockedSince : -1;
    const bearActive = t >= 0 && t < BEAR_DRAW_DURATION;
    const fisherActive = t >= fisherStart && t < fisherStart + FISHER_DRAW_DURATION;
    const scorpionActive = tScorpius >= 0 && tScorpius < BEAR_DRAW_DURATION;
    const nanaboujouActive = tScorpius >= nanaboujouStart && tScorpius < nanaboujouStart + FISHER_DRAW_DURATION;
    const orionActive = lockedIndex >= 0 && CONSTELLATIONS[lockedIndex].name === "Orion" &&
      lockedSince !== null && (elapsed - lockedSince < ORION_DRAW_DURATION ||
      (elapsed - lockedSince >= orionSecondStart && elapsed - lockedSince < orionSecondStart + FIRST_SLENDER_DRAW_DURATION));
    const active = bearActive || fisherActive || scorpionActive || nanaboujouActive || orionActive;
    const now = audioCtx.currentTime;
    swooshGain.gain.setTargetAtTime(active ? 0.025 : 0, now, 0.11);
    if (active) {
      const phase = bearActive ? t / BEAR_DRAW_DURATION
          : fisherActive ? (t - fisherStart) / FISHER_DRAW_DURATION
          : scorpionActive ? tScorpius / BEAR_DRAW_DURATION
          : nanaboujouActive ? (tScorpius - nanaboujouStart) / FISHER_DRAW_DURATION
          : (elapsed - lockedSince < ORION_DRAW_DURATION ?
              (elapsed - lockedSince) / ORION_DRAW_DURATION :
              (elapsed - lockedSince - orionSecondStart) / FIRST_SLENDER_DRAW_DURATION);
      swooshFilter.frequency.setTargetAtTime(
        350 + 1300 * clamp(phase, 0, 1),
        now,
        0.12,
      );
    }
  }
  function tone(freq, when, duration, gain = 0.03, type = "sine") {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator(),
      env = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(env).connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.04);
  }
  function twinkle() {
    if (!audioCtx || !audioOn) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66],
      f = notes[Math.floor(Math.random() * notes.length)];
    tone(f, audioCtx.currentTime, rand(1.8, 3.6), 0.008, "sine");
    tone(f * 2, audioCtx.currentTime + 0.1, 1.8, 0.002, "sine");
  }
  function discoveryChime() {
    if (!audioOn || !audioCtx) return;
    const t = audioCtx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, t + i * 0.14, 2.9, 0.017, "sine"),
    );
  }
  async function toggleAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      master = audioCtx.createGain();
      master.gain.value = 0.45;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      master.connect(filter).connect(audioCtx.destination);
      swooshOsc = audioCtx.createOscillator();
      swooshOsc.type = "sawtooth";
      swooshOsc.frequency.value = 95;
      swooshFilter = audioCtx.createBiquadFilter();
      swooshFilter.type = "lowpass";
      swooshFilter.frequency.value = 350;
      swooshGain = audioCtx.createGain();
      swooshGain.gain.value = 0;
      swooshOsc.connect(swooshFilter).connect(swooshGain).connect(master);
      swooshOsc.start();
      for (const f of [110, 164.81, 220, 329.63])
        for (const detune of [-3, 3]) {
          const osc = audioCtx.createOscillator(),
            g = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.value = f;
          osc.detune.value = detune;
          g.gain.value = 0.012;
          osc.connect(g).connect(master);
          osc.start();
        }
    }
    if (audioOn) {
      await audioCtx.suspend();
      audioOn = false;
      if (swooshGain) swooshGain.gain.value = 0;
      clearInterval(ambientTimer);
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
      if (k === "s") { calibrationTarget = "scorpius"; return; }
      if (k === "j") { calibrationTarget = "nanaboujou"; return; }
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
    if ("fhar g123456".includes(k)) {
      if (k === "f") $("full").click();
      else if (k === "h") hidePanel();
      else if (k === "a") toggleAudio();
      else if (k === "r") randomize();
      else if (k === "g") $("nearest").click();
      else if ("123456".includes(k) && source === "simulation") {
        presetSelect.value = String(Number(k) - 1);
        apply(CONSTELLATIONS[Number(k) - 1].target);
      }
    }
  });
})();