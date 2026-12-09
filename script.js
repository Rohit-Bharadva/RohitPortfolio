/* =========================================================
   ROHIT BHARADVA — PORTFOLIO
   Shared interactions: smooth scroll, reveal, magnetism
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Mobile nav ---------- */
  const menuToggle = document.querySelector(".menu-toggle");
  const mainNav = document.querySelector(".main-nav");
  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
      menuToggle.setAttribute("aria-expanded", String(!isOpen));
      mainNav.classList.toggle("is-open");
    });
    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        menuToggle.setAttribute("aria-expanded", "false");
        mainNav.classList.remove("is-open");
      });
    });
  }

  /* ---------- 2. Highlight current nav link ---------- */
  const here = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".main-nav a").forEach((link) => {
    const href = link.getAttribute("href").split("#")[0];
    if (href && href === here) link.classList.add("is-current");
  });

  /* ---------- 3. Footer year ---------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Footer mini-game: Rohit Run ---------- */
  const footerGame = document.querySelector("[data-footer-game]");
  if (footerGame) {
    const canvas = footerGame.querySelector("[data-game-canvas]");
    const ctx = canvas && canvas.getContext("2d");
    const stage = footerGame.querySelector("[data-game-stage]");
    const overlay = footerGame.querySelector("[data-game-overlay]");
    const prompt = footerGame.querySelector("[data-game-prompt]");
    const startButton = footerGame.querySelector("[data-game-start]");
    const jumpButton = footerGame.querySelector("[data-game-jump]");
    const duckButton = footerGame.querySelector("[data-game-duck]");
    const scoreOutput = footerGame.querySelector("[data-game-score]");
    const bestOutput = footerGame.querySelector("[data-game-best]");
    const distanceOutput = footerGame.querySelector("[data-game-distance]");
    const statusOutput = footerGame.querySelector("[data-game-status]");

    if (canvas && ctx && stage && overlay && startButton) {
      const GAME_HEIGHT = 176;
      const GROUND_OFFSET = 27;
      const palette = {
        sky: "#eef0f4",
        ground: "#e3e5ea",
        line: "#93969f",
        ink: "#14161b",
        mid: "#565a66",
        light: "#cdd0d8",
        white: "#f5f6f8",
        skin: "#c99574",
        skinShade: "#a8755b"
      };

      let worldWidth = 900;
      let pixelRatio = 1;
      let groundY = GAME_HEIGHT - GROUND_OFFSET;
      let gameState = "idle";
      let score = 0;
      let best = 0;
      let distance = 0;
      let speed = 4.6;
      let spawnCooldown = 72;
      let lastFrame = 0;
      let duckHeld = false;
      let phase = 0;
      let obstacles = [];

      const player = {
        x: 100,
        feet: groundY,
        velocityY: 0,
        jumping: false,
        ducking: false
      };

      const setPrompt = (message) => {
        if (prompt) prompt.textContent = message;
      };

      const setStatus = (message) => {
        if (statusOutput) statusOutput.textContent = message;
      };

      const updateReadout = () => {
        if (scoreOutput) scoreOutput.textContent = String(score).padStart(3, "0");
        if (bestOutput) bestOutput.textContent = String(best).padStart(3, "0");
        if (distanceOutput) distanceOutput.textContent = Math.floor(distance / 12) + " M";
      };

      const rect = (x, y, width, height, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(
          Math.round(x),
          Math.round(y),
          Math.max(1, Math.round(width)),
          Math.max(1, Math.round(height))
        );
      };

      function drawBackground() {
        const w = worldWidth;
        const ground = groundY;
        rect(0, 0, w, GAME_HEIGHT, palette.sky);

        // A quiet dotted sun sits behind the city.
        const sunX = Math.round(w * 0.79);
        const sunY = 42;
        for (let row = -4; row <= 4; row++) {
          for (let col = -4; col <= 4; col++) {
            if (row * row + col * col <= 14 && (row + col) % 2 === 0) {
              rect(sunX + col * 5, sunY + row * 5, 2, 2, palette.light);
            }
          }
        }

        // Distant buildings move slowly to give the scene depth.
        const farOffset = (distance * 0.16) % 126;
        const heights = [28, 43, 34, 50, 26, 39, 47, 31];
        for (let i = -2; i < Math.ceil(w / 126) + 2; i++) {
          const x = i * 126 - farOffset;
          const index = (i + 16) % heights.length;
          const buildingHeight = heights[index < 0 ? index + heights.length : index];
          const buildingWidth = 42 + ((i + 8) % 3) * 8;
          const y = ground - buildingHeight;
          rect(x, y, buildingWidth, buildingHeight, "#d8dbe2");
          rect(x + 6, y + 8, 5, 5, "#eef0f4");
          rect(x + 19, y + 8, 5, 5, "#eef0f4");
          rect(x + 6, y + 20, 5, 5, "#eef0f4");
          if (buildingHeight > 38) rect(x + 19, y + 20, 5, 5, "#eef0f4");
          rect(x + buildingWidth - 5, y - 5, 3, 5, "#cdd0d8");
        }

        rect(0, ground, w, GAME_HEIGHT - ground, palette.ground);
        rect(0, ground, w, 2, palette.line);
        const dashOffset = (distance * 1.25) % 42;
        for (let x = -dashOffset; x < w + 30; x += 42) {
          rect(x, ground + 12, 19, 2, "#c3c7d0");
        }
      }

      function drawBuilding(obstacle) {
        const x = obstacle.x;
        const y = groundY - obstacle.height;
        const w = obstacle.width;
        rect(x + 3, y + 5, w - 6, obstacle.height - 5, palette.mid);
        rect(x, y + 10, 5, obstacle.height - 10, palette.ink);
        rect(x + w - 5, y + 2, 5, obstacle.height - 2, palette.ink);
        rect(x + 5, y, w - 10, 7, palette.ink);
        rect(x + 9, y - 5, 3, 5, palette.ink);
        rect(x + 9, y + 13, 5, 6, palette.white);
        if (w > 28) rect(x + 19, y + 13, 5, 6, palette.white);
        if (obstacle.height > 39) {
          rect(x + 9, y + 25, 5, 6, palette.white);
          if (w > 28) rect(x + 19, y + 25, 5, 6, palette.white);
        }
      }

      function drawAirplane(obstacle) {
        const x = obstacle.x;
        const y = obstacle.y;
        rect(x - 15, y + 8, 12, 2, palette.light);
        rect(x - 7, y + 8, 3, 2, palette.line);
        rect(x + 4, y + 7, 37, 5, palette.ink);
        rect(x, y + 6, 8, 7, palette.ink);
        rect(x + 11, y + 1, 15, 6, palette.mid);
        rect(x + 16, y - 4, 7, 6, palette.ink);
        rect(x + 29, y + 2, 8, 5, palette.mid);
        rect(x + 35, y + 4, 7, 8, palette.ink);
        rect(x + 8, y + 12, 25, 3, palette.ink);
        rect(x + 39, y + 5, 2, 9, palette.ink);
      }

      function drawBikeWheel(cx, cy) {
        // Rotating spokes with a chunky pixel rim.
        ctx.save();
        ctx.translate(Math.round(cx), Math.round(cy));
        ctx.rotate(phase * 0.72);
        ctx.strokeStyle = palette.mid;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let spoke = 0; spoke < 8; spoke++) {
          const angle = (Math.PI * 2 * spoke) / 8;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(angle) * 7, Math.sin(angle) * 7);
        }
        ctx.stroke();
        ctx.restore();

        rect(cx - 2, cy - 10, 4, 2, palette.ink);
        rect(cx + 5, cy - 7, 3, 3, palette.ink);
        rect(cx + 8, cy - 2, 2, 4, palette.ink);
        rect(cx + 5, cy + 5, 3, 3, palette.ink);
        rect(cx - 2, cy + 8, 4, 2, palette.ink);
        rect(cx - 8, cy + 5, 3, 3, palette.ink);
        rect(cx - 10, cy - 2, 2, 4, palette.ink);
        rect(cx - 8, cy - 7, 3, 3, palette.ink);
        rect(cx - 2, cy - 2, 4, 4, palette.ink);
      }

      function drawBikeLine(x1, y1, x2, y2, color, width = 3) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = "square";
        ctx.lineJoin = "miter";
        ctx.beginPath();
        ctx.moveTo(Math.round(x1), Math.round(y1));
        ctx.lineTo(Math.round(x2), Math.round(y2));
        ctx.stroke();
      }

      function drawBoy() {
        const x = Math.round(player.x);
        const feet = Math.round(player.feet);
        const wheelY = feet - 10;
        const rearX = x + 14;
        const frontX = x + 52;
        const crankX = x + 34;
        const crankY = wheelY - 1;
        const seatX = x + 26;
        const seatY = wheelY - 20;
        const handleX = x + 47;
        const handleY = wheelY - 23;
        const crouched = player.ducking && !player.jumping;

        // Small shadow under the whole bicycle.
        rect(x + 3, groundY + 2, 64, 3, "#c3c7d0");

        // Wheels and frame are drawn behind the rider.
        drawBikeWheel(rearX, wheelY);
        drawBikeWheel(frontX, wheelY);

        drawBikeLine(rearX, wheelY, seatX, seatY, palette.mid, 3);
        drawBikeLine(seatX, seatY, crankX, crankY, palette.mid, 3);
        drawBikeLine(crankX, crankY, rearX, wheelY, palette.mid, 3);
        drawBikeLine(seatX, seatY, handleX, handleY, palette.mid, 3);
        drawBikeLine(handleX, handleY, frontX, wheelY, palette.mid, 3);
        drawBikeLine(crankX, crankY, frontX, wheelY, palette.mid, 3);

        // Seat, handlebar and pedals.
        drawBikeLine(seatX - 5, seatY - 1, seatX + 5, seatY - 1, palette.ink, 3);
        drawBikeLine(handleX - 1, handleY - 5, handleX + 6, handleY - 5, palette.ink, 3);
        drawBikeLine(handleX + 1, handleY - 5, handleX, handleY + 1, palette.ink, 2);

        const pedalAngle = phase * 1.35;
        const pedal1X = crankX + Math.cos(pedalAngle) * 6;
        const pedal1Y = crankY + Math.sin(pedalAngle) * 5;
        const pedal2X = crankX - Math.cos(pedalAngle) * 6;
        const pedal2Y = crankY - Math.sin(pedalAngle) * 5;
        rect(pedal1X - 3, pedal1Y - 1, 7, 3, palette.ink);
        rect(pedal2X - 3, pedal2Y - 1, 7, 3, palette.mid);

        // Rider leans toward the handlebar when ducking beneath an airplane.
        const headTop = crouched ? feet - 45 : feet - 62;
        const bodyTop = crouched ? feet - 31 : feet - 43;
        const bodyX = crouched ? x + 26 : x + 24;

        // Far arm and far leg.
        drawBikeLine(bodyX + 10, bodyTop + 7, handleX + 1, handleY - 1, palette.skinShade, 4);
        drawBikeLine(bodyX + 7, bodyTop + 18, pedal2X, pedal2Y, palette.mid, 5);

        // Shirt and small backpack.
        rect(bodyX, bodyTop, 18, crouched ? 12 : 17, palette.ink);
        rect(bodyX - 4, bodyTop + 3, 6, 11, palette.mid);
        rect(bodyX + 4, bodyTop + 2, 4, 13, palette.mid);

        // Near arm reaching for the handlebar.
        drawBikeLine(bodyX + 13, bodyTop + 5, handleX + 1, handleY + 1, palette.skin, 4);
        rect(handleX - 1, handleY - 1, 4, 4, palette.skinShade);

        // Pedalling leg follows the crank's circular motion.
        drawBikeLine(bodyX + 7, bodyTop + (crouched ? 10 : 15), pedal1X, pedal1Y, palette.mid, 5);
        drawBikeLine(pedal1X, pedal1Y, pedal1X + 5, pedal1Y, palette.ink, 4);

        // Head, hair and tiny face detail.
        rect(x + 23, headTop, 18, 7, palette.ink);
        rect(x + 20, headTop + 5, 22, 7, palette.ink);
        rect(x + 24, headTop + 8, 17, 13, palette.skin);
        rect(x + 21, headTop + 7, 5, 10, palette.ink);
        rect(x + 37, headTop + 14, 4, 3, palette.skinShade);
        rect(x + 35, headTop + 12, 2, 2, palette.ink);
        rect(x + 25, headTop + 4, 13, 3, palette.mid);
      }

      function drawScene() {
        drawBackground();
        obstacles.forEach((obstacle) => {
          if (obstacle.type === "building") drawBuilding(obstacle);
          else drawAirplane(obstacle);
        });
        drawBoy();
      }

      function resizeCanvas() {
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width) return;
        worldWidth = bounds.width;
        pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(worldWidth * pixelRatio);
        canvas.height = Math.round(GAME_HEIGHT * pixelRatio);
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        ctx.imageSmoothingEnabled = false;
        groundY = GAME_HEIGHT - GROUND_OFFSET;
        player.x = Math.max(42, Math.min(108, worldWidth * 0.13));
        if (gameState !== "running") player.feet = groundY;
        drawScene();
      }

      function resetGame() {
        score = 0;
        distance = 0;
        speed = 4.6;
        spawnCooldown = 72;
        phase = 0;
        duckHeld = false;
        player.feet = groundY;
        player.velocityY = 0;
        player.jumping = false;
        player.ducking = false;
        obstacles = [];
        if (duckButton) duckButton.classList.remove("is-pressed");
        updateReadout();
      }

      function startGame() {
        const alreadyRunning = gameState === "running";
        resetGame();
        gameState = "running";
        lastFrame = 0;
        startButton.textContent = "Restart";
        overlay.classList.add("is-hidden");
        setStatus("Game started. Jump over buildings and duck under airplanes.");
        if (!alreadyRunning) {
          window.requestAnimationFrame(gameLoop);
        }
      }

      function finishGame() {
        gameState = "over";
        duckHeld = false;
        player.ducking = false;
        if (duckButton) duckButton.classList.remove("is-pressed");
        best = Math.max(best, score);
        updateReadout();
        startButton.textContent = "Run again";
        setPrompt("RUN OVER · " + score + " M");
        overlay.classList.remove("is-hidden");
        setStatus("Run over. Score " + score + ". Press Run again to play.");
      }

      function jump() {
        if (gameState !== "running") return;
        if (!player.jumping && player.feet >= groundY - 1) {
          player.velocityY = -10.4;
          player.jumping = true;
          player.ducking = false;
        }
      }

      function setDucking(active) {
        duckHeld = active;
        player.ducking = active && !player.jumping && gameState === "running";
        if (duckButton) duckButton.classList.toggle("is-pressed", active);
      }

      function rectanglesOverlap(a, b) {
        return a.x < b.x + b.width && a.x + a.width > b.x &&
          a.y < b.y + b.height && a.y + a.height > b.y;
      }

      function spawnObstacle() {
        if (Math.random() < 0.29) {
          obstacles.push({
            type: "plane",
            x: worldWidth + 30,
            y: groundY - 51,
            width: 44,
            height: 17
          });
        } else {
          const width = 24 + Math.floor(Math.random() * 14);
          const height = 29 + Math.floor(Math.random() * 28);
          obstacles.push({
            type: "building",
            x: worldWidth + 24,
            width,
            height
          });
        }
        spawnCooldown = Math.max(57, 83 + Math.random() * 48 - (speed - 4.6) * 4);
      }

      function gameLoop(timestamp) {
        if (gameState !== "running") return;
        const delta = lastFrame ? Math.min((timestamp - lastFrame) / 16.67, 2) : 1;
        lastFrame = timestamp;

        distance += speed * delta;
        score = Math.floor(distance / 38);
        speed = Math.min(9.1, 4.6 + score * 0.018);
        phase += 0.19 * delta;

        if (player.jumping) {
          player.velocityY += 0.57 * delta;
          player.feet += player.velocityY * delta;
          if (player.feet >= groundY) {
            player.feet = groundY;
            player.velocityY = 0;
            player.jumping = false;
          }
        }
        player.ducking = duckHeld && !player.jumping;

        spawnCooldown -= delta;
        if (spawnCooldown <= 0) spawnObstacle();

        obstacles.forEach((obstacle) => {
          obstacle.x -= speed * delta * (obstacle.type === "plane" ? 1.08 : 1);
        });
        obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -30);

        // Collision bounds cover the bicycle and rider together.
        const playerHeight = player.ducking ? 35 : 58;
        const playerBox = {
          x: player.x + 3,
          y: player.feet - playerHeight,
          width: 59,
          height: playerHeight - 2
        };

        for (const obstacle of obstacles) {
          const obstacleBox = obstacle.type === "building"
            ? {
                x: obstacle.x + 2,
                y: groundY - obstacle.height + 3,
                width: obstacle.width - 4,
                height: obstacle.height - 3
              }
            : {
                x: obstacle.x + 4,
                y: obstacle.y + 2,
                width: 36,
                height: 13
              };

          if (rectanglesOverlap(playerBox, obstacleBox)) {
            finishGame();
            break;
          }
        }

        updateReadout();
        drawScene();

        if (gameState === "running") {
          window.requestAnimationFrame(gameLoop);
        }
      }

      startButton.addEventListener("click", () => {
        startGame();
        stage.focus({ preventScroll: true });
      });

      stage.addEventListener("click", () => {
        if (gameState !== "running") startGame();
        else jump();
        stage.focus({ preventScroll: true });
      });

      if (jumpButton) {
        jumpButton.addEventListener("click", () => {
          if (gameState !== "running") startGame();
          jump();
          stage.focus({ preventScroll: true });
        });
      }

      if (duckButton) {
        duckButton.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          if (gameState !== "running") startGame();
          setDucking(true);
          try { duckButton.setPointerCapture(event.pointerId); } catch (error) {}
        });
        ["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
          duckButton.addEventListener(eventName, () => setDucking(false));
        });
      }

      footerGame.addEventListener("keydown", (event) => {
        const buttonTarget = event.target && event.target.closest && event.target.closest("button");
        if (buttonTarget && event.code === "Space") return;

        if (event.code === "Space" || event.code === "ArrowUp") {
          event.preventDefault();
          if (gameState !== "running") startGame();
          else jump();
        }
        if (event.code === "ArrowDown") {
          event.preventDefault();
          if (gameState !== "running") startGame();
          setDucking(true);
        }
      });

      footerGame.addEventListener("keyup", (event) => {
        if (event.code === "ArrowDown") setDucking(false);
      });

      window.addEventListener("blur", () => setDucking(false));

      if ("ResizeObserver" in window) {
        const resizeObserver = new ResizeObserver(resizeCanvas);
        resizeObserver.observe(canvas);
      } else {
        window.addEventListener("resize", resizeCanvas);
      }

      if (bestOutput) bestOutput.textContent = "000";
      resizeCanvas();
      updateReadout();
      setStatus("Game ready. Press Start run or tap the game.");
    }
  }

  /* ---------- 5. Lenis smooth scroll ---------- */
  if (typeof Lenis !== "undefined" && !reduceMotion) {
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    window.__lenis = lenis;
  }

  /* ---------- 6. Scroll progress bar ---------- */
  const bar = document.querySelector(".scroll-progress");
  if (bar) {
    const updateBar = () => {
      const h = document.documentElement;
      const scrolled = h.scrollTop;
      const height = h.scrollHeight - h.clientHeight;
      bar.style.width = height > 0 ? `${(scrolled / height) * 100}%` : "0%";
    };
    document.addEventListener("scroll", updateBar, { passive: true });
    updateBar();
  }

  /* ---------- 7. Scroll reveal ---------- */
  const revealEls = document.querySelectorAll(".reveal, .reveal-left, .reveal-right");
  if (revealEls.length) {
    if (reduceMotion) {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -60px 0px" }
      );
      revealEls.forEach((el) => io.observe(el));
    }
  }

  /* ---------- 8. Inspector frame in-view state (mobile/no-hover) ---------- */
  const inspectors = document.querySelectorAll(".inspector");
  if (inspectors.length && !reduceMotion) {
    const ioInspect = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setTimeout(() => entry.target.classList.add("is-visible"), 250);
          }
        });
      },
      { threshold: 0.5 }
    );
    inspectors.forEach((el) => ioInspect.observe(el));
  }

  /* ---------- 10. Magnetic buttons ---------- */
  if (!reduceMotion && window.matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll(".magnetic").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "translate(0,0)";
      });
    });
  }
});
