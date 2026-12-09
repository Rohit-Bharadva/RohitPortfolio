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

      function drawBoy() {
        const x = Math.round(player.x);
        const feet = Math.round(player.feet);
        const running = gameState === "running";
        const step = Math.sin(phase) > 0;
        rect(x + 8, groundY + 2, 34, 3, "#c3c7d0");

        if (player.ducking && !player.jumping) {
          const top = feet - 31;
          rect(x + 20, top + 3, 17, 12, palette.skin);
          rect(x + 19, top, 18, 7, palette.ink);
          rect(x + 30, top + 9, 8, 3, palette.skinShade);
          rect(x + 6, top + 15, 27, 11, palette.ink);
          rect(x + 3, top + 19, 9, 7, palette.mid);
          rect(x + 14, top + 25, 18, 5, palette.mid);
          rect(x + 2, top + 26, 12, 4, palette.ink);
          rect(x + 29, top + 25, 13, 4, palette.ink);
          return;
        }

        const top = feet - 55;
        // Head and hair.
        rect(x + 15, top + 1, 20, 7, palette.ink);
        rect(x + 11, top + 6, 26, 7, palette.ink);
        rect(x + 15, top + 10, 21, 15, palette.skin);
        rect(x + 12, top + 8, 7, 12, palette.ink);
        rect(x + 32, top + 17, 5, 3, palette.skinShade);
        rect(x + 30, top + 15, 2, 2, palette.ink);

        // Shirt and backpack.
        rect(x + 10, top + 25, 25, 20, palette.ink);
        rect(x + 7, top + 28, 5, 13, palette.mid);
        rect(x + 34, top + 28, 5, 12, palette.skin);
        rect(x + 12, top + 27, 4, 16, palette.mid);

        // Alternating legs give the little runner a simple pixel run cycle.
        if (running && step) {
          rect(x + 5, top + 32, 5, 11, palette.skin);
          rect(x + 13, top + 43, 7, 10, palette.mid);
          rect(x + 27, top + 44, 7, 7, palette.mid);
          rect(x + 9, top + 51, 10, 4, palette.ink);
          rect(x + 28, top + 49, 10, 4, palette.ink);
        } else {
          rect(x + 5, top + 29, 5, 12, palette.skin);
          rect(x + 14, top + 44, 7, 7, palette.mid);
          rect(x + 26, top + 43, 7, 10, palette.mid);
          rect(x + 12, top + 49, 10, 4, palette.ink);
          rect(x + 26, top + 51, 10, 4, palette.ink);
        }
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

        const playerHeight = player.ducking ? 25 : 48;
        const playerBox = {
          x: player.x + 10,
          y: player.feet - playerHeight,
          width: 25,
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
