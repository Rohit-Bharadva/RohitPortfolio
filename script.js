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

  /* ---------- Footer mini-game: Pixel Quest ---------- */
  const footerGame = document.querySelector("[data-footer-game]");
  if (footerGame) {
    const canvas = footerGame.querySelector("[data-game-canvas]");
    const ctx = canvas && canvas.getContext("2d");
    const stage = footerGame.querySelector("[data-game-stage]");
    const overlay = footerGame.querySelector("[data-game-overlay]");
    const prompt = footerGame.querySelector("[data-game-prompt]");
    const startButton = footerGame.querySelector("[data-game-start]");
    const leftButton = footerGame.querySelector("[data-game-left]");
    const rightButton = footerGame.querySelector("[data-game-right]");
    const jumpButton = footerGame.querySelector("[data-game-jump]");
    const scoreOutput = footerGame.querySelector("[data-game-score]");
    const bestOutput = footerGame.querySelector("[data-game-best]");
    const distanceOutput = footerGame.querySelector("[data-game-distance]");
    const statusOutput = footerGame.querySelector("[data-game-status]");

    if (canvas && ctx && stage && overlay && startButton) {
      const GAME_HEIGHT = 176;
      const GROUND_Y = 146;
      const LEVEL_WIDTH = 3380;
      const GOAL_X = 3260;
      const palette = {
        sky: "#f5f6f8",
        ink: "#14161b",
        mid: "#565a66",
        soft: "#93969f",
        line: "#e3e5ea",
        pale: "#eceef2",
        white: "#ffffff",
        skin: "#c99574",
        skinShade: "#a8755b",
        token: "#b28b4e",
        tokenLight: "#e0c58f"
      };

      const platformSeed = [
        { x: 0, y: GROUND_Y, w: 500, h: 30, ground: true },
        { x: 550, y: GROUND_Y, w: 430, h: 30, ground: true },
        { x: 1030, y: GROUND_Y, w: 420, h: 30, ground: true },
        { x: 1500, y: GROUND_Y, w: 380, h: 30, ground: true },
        { x: 1940, y: GROUND_Y, w: 430, h: 30, ground: true },
        { x: 2430, y: GROUND_Y, w: 390, h: 30, ground: true },
        { x: 2880, y: GROUND_Y, w: 500, h: 30, ground: true },
        { x: 360, y: 116, w: 88, h: 9 },
        { x: 815, y: 105, w: 86, h: 9 },
        { x: 1250, y: 113, w: 92, h: 9 },
        { x: 1710, y: 96, w: 94, h: 9 },
        { x: 2160, y: 108, w: 94, h: 9 },
        { x: 2640, y: 100, w: 100, h: 9 },
        { x: 3045, y: 112, w: 90, h: 9 }
      ];
      const tokenSeed = [
        { x: 220, y: 119 }, { x: 400, y: 88 }, { x: 680, y: 119 },
        { x: 855, y: 76 }, { x: 1135, y: 119 }, { x: 1295, y: 84 },
        { x: 1605, y: 119 }, { x: 1755, y: 67 }, { x: 2050, y: 119 },
        { x: 2205, y: 79 }, { x: 2535, y: 119 }, { x: 2690, y: 71 },
        { x: 2995, y: 119 }, { x: 3090, y: 83 }
      ];
      const enemySeed = [
        { x: 710, min: 660, max: 760 }, { x: 1160, min: 1100, max: 1215 },
        { x: 1635, min: 1570, max: 1710 }, { x: 2260, min: 2195, max: 2320 },
        { x: 2775, min: 2700, max: 2800 }
      ];

      let worldWidth = 900;
      let pixelRatio = 1;
      let cameraX = 0;
      let gameState = "idle";
      let score = 0;
      let best = 0;
      let lastFrame = 0;
      let clock = 0;
      let platforms = [];
      let tokens = [];
      let enemies = [];
      let particles = [];
      const input = { left: false, right: false };

      const player = {
        x: 54, y: GROUND_Y - 27, w: 18, h: 27,
        vx: 0, vy: 0, onGround: true, face: 1, runPhase: 0
      };

      const setPrompt = (message) => { if (prompt) prompt.textContent = message; };
      const setStatus = (message) => { if (statusOutput) statusOutput.textContent = message; };

      function updateReadout() {
        if (scoreOutput) scoreOutput.textContent = String(score).padStart(3, "0");
        if (bestOutput) bestOutput.textContent = String(best).padStart(3, "0");
        if (distanceOutput) {
          const progress = Math.max(0, Math.min(100, Math.floor((player.x / GOAL_X) * 100)));
          distanceOutput.textContent = progress + "%";
        }
      }

      function rect(x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
      }

      function drawBackground() {
        rect(0, 0, worldWidth, GAME_HEIGHT, palette.sky);
        const sunX = Math.round(worldWidth * 0.78);
        for (let yy = -3; yy <= 3; yy++) {
          for (let xx = -3; xx <= 3; xx++) {
            if (xx * xx + yy * yy <= 8) rect(sunX + xx * 5, 35 + yy * 5, 2, 2, palette.line);
          }
        }
        const cloudOffset = (cameraX * 0.12) % 230;
        for (let i = -1; i < Math.ceil(worldWidth / 230) + 2; i++) {
          const x = i * 230 - cloudOffset;
          rect(x + 22, 34, 35, 3, "#eef0f4");
          rect(x + 30, 29, 20, 5, "#eef0f4");
          rect(x + 15, 37, 48, 2, "#eef0f4");
        }
        const skylineOffset = (cameraX * 0.24) % 142;
        const heights = [31, 47, 36, 56, 28, 42, 51, 34];
        for (let i = -2; i < Math.ceil(worldWidth / 142) + 2; i++) {
          const x = i * 142 - skylineOffset;
          const idx = (i + 16) % heights.length;
          const h = heights[idx < 0 ? idx + heights.length : idx];
          rect(x, GROUND_Y - h, 48, h, "#eceef2");
          rect(x + 8, GROUND_Y - h + 9, 5, 5, "#f5f6f8");
          rect(x + 22, GROUND_Y - h + 9, 5, 5, "#f5f6f8");
          if (h > 40) rect(x + 8, GROUND_Y - h + 22, 5, 5, "#f5f6f8");
          rect(x + 5, GROUND_Y - h - 3, 38, 3, "#e3e5ea");
        }
      }

      function drawPlatform(p) {
        const sx = p.x - cameraX;
        if (sx > worldWidth + 5 || sx + p.w < -5) return;
        if (p.ground) {
          rect(sx, p.y, p.w, p.h, "#eef0f4");
          rect(sx, p.y, p.w, 3, palette.mid);
          rect(sx, p.y + 7, p.w, 1, palette.line);
          for (let x = sx + 12; x < sx + p.w; x += 34) {
            rect(x, p.y + 13, 12, 2, "#e3e5ea");
          }
        } else {
          rect(sx, p.y, p.w, p.h, palette.ink);
          rect(sx + 3, p.y + 3, p.w - 6, 3, "#cdd0d8");
          for (let x = sx + 9; x < sx + p.w - 5; x += 22) {
            rect(x, p.y + 5, 4, 2, palette.mid);
          }
        }
      }

      function drawToken(token) {
        const x = token.x - cameraX;
        if (x < -16 || x > worldWidth + 16 || token.taken) return;
        const bob = Math.sin(clock * 0.08 + token.x) * 2;
        rect(x - 5, token.y - 6 + bob, 10, 12, palette.token);
        rect(x - 3, token.y - 8 + bob, 6, 2, palette.tokenLight);
        rect(x - 2, token.y - 3 + bob, 4, 6, palette.white);
        rect(x - 5, token.y + 6 + bob, 10, 2, palette.token);
      }

      function drawBug(enemy) {
        const x = enemy.x - cameraX;
        if (x < -20 || x > worldWidth + 20) return;
        const bob = Math.sin(clock * 0.12 + enemy.x) * 1;
        rect(x - 8, enemy.y + 8 + bob, 5, 3, palette.ink);
        rect(x + 4, enemy.y + 8 + bob, 5, 3, palette.ink);
        rect(x - 8, enemy.y + 2 + bob, 16, 8, palette.mid);
        rect(x - 5, enemy.y - 2 + bob, 10, 7, palette.ink);
        rect(x - 3, enemy.y, 2, 2, palette.white);
        rect(x + 2, enemy.y, 2, 2, palette.white);
        rect(x - 2, enemy.y + 4 + bob, 1, 1, palette.ink);
        rect(x + 2, enemy.y + 4 + bob, 1, 1, palette.ink);
        rect(x - 11, enemy.y - 3 + bob, 3, 5, palette.ink);
        rect(x + 8, enemy.y - 3 + bob, 3, 5, palette.ink);
      }

      function drawPlayer() {
        const sx = Math.round(player.x - cameraX);
        const sy = Math.round(player.y);
        const moving = Math.abs(player.vx) > 0.2 && player.onGround;
        const swing = moving ? Math.sin(player.runPhase) * 3 : 0;
        ctx.save();
        ctx.translate(sx + (player.face < 0 ? player.w : 0), sy);
        if (player.face < 0) ctx.scale(-1, 1);
        // Backpack and hoodie.
        rect(1, 11, 5, 10, palette.mid);
        rect(5, 10, 10, 11, palette.ink);
        rect(7, 12, 5, 6, "#777d89");
        // Neck, face and hair.
        rect(7, 5, 8, 8, palette.skin);
        rect(6, 2, 10, 5, palette.ink);
        rect(5, 4, 3, 6, palette.ink);
        rect(13, 7, 2, 2, palette.ink);
        rect(9, 9, 2, 2, palette.skinShade);
        // Arms.
        rect(3, 12 + swing, 3, 7, palette.skin);
        rect(13, 12 - swing, 3, 7, palette.skin);
        // Legs and shoes.
        rect(6, 20, 4, 5 + Math.max(0, swing), palette.ink);
        rect(11, 20, 4, 5 + Math.max(0, -swing), palette.mid);
        rect(4, 24 + Math.max(0, swing), 6, 3, palette.ink);
        rect(11, 24 + Math.max(0, -swing), 6, 3, palette.ink);
        // Tiny highlight on the backpack strap.
        rect(6, 11, 1, 7, "#cdd0d8");
        ctx.restore();
        if (player.onGround) rect(sx - 1, GROUND_Y + 3, 20, 2, "#dfe2e8");
      }

      function drawPortal() {
        const x = GOAL_X - cameraX;
        if (x < -40 || x > worldWidth + 40) return;
        rect(x - 13, GROUND_Y - 52, 26, 52, palette.ink);
        rect(x - 9, GROUND_Y - 47, 18, 47, "#cdd0d8");
        rect(x - 5, GROUND_Y - 42, 10, 42, palette.white);
        rect(x - 2, GROUND_Y - 37, 4, 32, palette.tokenLight);
        rect(x - 17, GROUND_Y - 4, 34, 4, palette.mid);
        rect(x - 4, GROUND_Y - 59, 8, 7, palette.ink);
        rect(x - 2, GROUND_Y - 57, 4, 3, palette.tokenLight);
      }

      function drawScene() {
        drawBackground();
        platforms.forEach(drawPlatform);
        tokens.forEach(drawToken);
        enemies.forEach(drawBug);
        drawPortal();
        drawPlayer();
        // Small, quiet level marker.
        rect(12, 12, 38, 2, palette.line);
        rect(12, 12, Math.max(2, 38 * Math.min(1, player.x / GOAL_X)), 2, palette.mid);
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
        cameraX = Math.max(0, Math.min(LEVEL_WIDTH - worldWidth, player.x - worldWidth * 0.28));
        drawScene();
      }

      function makeLevel() {
        platforms = platformSeed.map((p) => ({ ...p }));
        tokens = tokenSeed.map((t) => ({ ...t, taken: false }));
        enemies = enemySeed.map((e) => ({
          x: e.x, startX: e.x, min: e.min, max: e.max,
          y: GROUND_Y - 17, direction: 1, alive: true
        }));
        particles = [];
      }

      function resetGame() {
        score = 0;
        clock = 0;
        cameraX = 0;
        input.left = false;
        input.right = false;
        player.x = 54;
        player.y = GROUND_Y - player.h;
        player.vx = 0;
        player.vy = 0;
        player.onGround = true;
        player.face = 1;
        player.runPhase = 0;
        makeLevel();
        updateReadout();
      }

      function startGame() {
        resetGame();
        gameState = "running";
        lastFrame = 0;
        startButton.textContent = "Restart";
        overlay.classList.add("is-hidden");
        setStatus("Level started. Move with the arrow keys or buttons, jump over gaps and collect the code tokens.");
        window.requestAnimationFrame(gameLoop);
        stage.focus({ preventScroll: true });
      }

      function finishGame(won) {
        gameState = won ? "won" : "over";
        best = Math.max(best, score);
        updateReadout();
        startButton.textContent = won ? "Play again" : "Try again";
        setPrompt((won ? "LEVEL CLEAR" : "TRY AGAIN") + " · " + score + " PTS");
        overlay.classList.remove("is-hidden");
        setStatus(won ? "Level complete. You collected " + score + " points." : "Level ended. Press Try again to restart.");
      }

      function jump() {
        if (gameState !== "running") return;
        if (player.onGround) {
          player.vy = -8.6;
          player.onGround = false;
        }
      }

      function rectsOverlap(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x &&
          a.y < b.y + b.h && a.y + a.h > b.y;
      }

      function addBurst(x, y) {
        for (let i = 0; i < 6; i++) {
          particles.push({
            x, y, vx: (Math.random() - 0.5) * 2.8,
            vy: -1 - Math.random() * 2.1, life: 22
          });
        }
      }

      function updateGame(delta) {
        clock += delta;
        const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (direction) {
          player.vx = direction * 3.05;
          player.face = direction;
        } else {
          player.vx *= Math.pow(0.72, delta);
          if (Math.abs(player.vx) < 0.08) player.vx = 0;
        }

        const previousY = player.y;
        const previousBottom = player.y + player.h;
        player.x = Math.max(0, Math.min(LEVEL_WIDTH - player.w, player.x + player.vx * delta));
        player.vy += 0.48 * delta;
        player.y += player.vy * delta;
        player.onGround = false;

        // Land only when falling onto the top of a platform.
        if (player.vy >= 0) {
          for (const p of platforms) {
            const overlapsX = player.x + player.w - 2 > p.x && player.x + 2 < p.x + p.w;
            const nextBottom = player.y + player.h;
            if (overlapsX && previousBottom <= p.y + 3 && nextBottom >= p.y && previousY < p.y + 4) {
              player.y = p.y - player.h;
              player.vy = 0;
              player.onGround = true;
              break;
            }
          }
        }

        if (player.onGround && Math.abs(player.vx) > 0.2) player.runPhase += 0.3 * delta;

        // Pick up code tokens.
        tokens.forEach((token) => {
          if (token.taken) return;
          const dx = (player.x + player.w / 2) - token.x;
          const dy = (player.y + player.h / 2) - token.y;
          if (Math.hypot(dx, dy) < 19) {
            token.taken = true;
            score += 10;
            addBurst(token.x, token.y);
          }
        });

        // Bugs can be jumped on; a side collision ends the run.
        for (const enemy of enemies) {
          if (!enemy.alive) continue;
          enemy.x += enemy.direction * 0.7 * delta;
          if (enemy.x < enemy.min || enemy.x > enemy.max) enemy.direction *= -1;
          const box = { x: enemy.x - 8, y: enemy.y - 2, w: 16, h: 13 };
          const hero = { x: player.x + 2, y: player.y + 2, w: player.w - 4, h: player.h - 3 };
          if (rectsOverlap(hero, box)) {
            if (player.vy > 0 && previousBottom <= enemy.y + 5) {
              enemy.alive = false;
              player.y = enemy.y - player.h + 2;
              player.vy = -5.2;
              player.onGround = false;
              score += 25;
              addBurst(enemy.x, enemy.y);
            } else {
              finishGame(false);
              return;
            }
          }
        }

        particles = particles.filter((p) => p.life > 0);
        particles.forEach((p) => {
          p.x += p.vx * delta;
          p.y += p.vy * delta;
          p.vy += 0.08 * delta;
          p.life -= delta;
        });

        if (player.y > GAME_HEIGHT + 35) {
          finishGame(false);
          return;
        }
        if (player.x >= GOAL_X) {
          finishGame(true);
          return;
        }
        cameraX = Math.max(0, Math.min(LEVEL_WIDTH - worldWidth, player.x - worldWidth * 0.28));
      }

      function gameLoop(timestamp) {
        if (gameState !== "running") return;
        const delta = lastFrame ? Math.min((timestamp - lastFrame) / 16.67, 2) : 1;
        lastFrame = timestamp;
        updateGame(delta);
        updateReadout();
        drawScene();
        if (gameState === "running") window.requestAnimationFrame(gameLoop);
      }

      function setButtonState(button, active) {
        if (button) button.classList.toggle("is-pressed", active);
      }

      function bindDirectionButton(button, direction) {
        if (!button) return;
        const down = (event) => {
          event.preventDefault();
          if (gameState !== "running") startGame();
          input[direction] = true;
          setButtonState(button, true);
          try { button.setPointerCapture(event.pointerId); } catch (error) {}
        };
        const up = () => {
          input[direction] = false;
          setButtonState(button, false);
        };
        button.addEventListener("pointerdown", down);
        ["pointerup", "pointercancel", "lostpointercapture", "pointerleave"].forEach((name) => {
          button.addEventListener(name, up);
        });
      }

      bindDirectionButton(leftButton, "left");
      bindDirectionButton(rightButton, "right");

      startButton.addEventListener("click", startGame);
      if (jumpButton) {
        jumpButton.addEventListener("click", () => {
          if (gameState !== "running") startGame();
          jump();
          stage.focus({ preventScroll: true });
        });
      }

      stage.addEventListener("click", () => {
        if (gameState !== "running") startGame();
        else jump();
        stage.focus({ preventScroll: true });
      });

      footerGame.addEventListener("keydown", (event) => {
        const onButton = event.target && event.target.closest && event.target.closest("button");
        if (onButton) return;
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space", "KeyA", "KeyD"].includes(event.code)) {
          event.preventDefault();
        }
        if (event.code === "ArrowLeft" || event.code === "KeyA") {
          if (gameState !== "running") startGame();
          input.left = true;
        }
        if (event.code === "ArrowRight" || event.code === "KeyD") {
          if (gameState !== "running") startGame();
          input.right = true;
        }
        if (event.code === "Space" || event.code === "ArrowUp") {
          if (gameState !== "running") startGame();
          jump();
        }
      });

      footerGame.addEventListener("keyup", (event) => {
        if (event.code === "ArrowLeft" || event.code === "KeyA") input.left = false;
        if (event.code === "ArrowRight" || event.code === "KeyD") input.right = false;
      });

      window.addEventListener("blur", () => {
        input.left = false;
        input.right = false;
        setButtonState(leftButton, false);
        setButtonState(rightButton, false);
      });

      if ("ResizeObserver" in window) {
        const resizeObserver = new ResizeObserver(resizeCanvas);
        resizeObserver.observe(canvas);
      } else {
        window.addEventListener("resize", resizeCanvas);
      }

      if (bestOutput) bestOutput.textContent = "000";
      resizeCanvas();
      resetGame();
      drawScene();
      updateReadout();
      setStatus("Game ready. Press Play level or tap the game to start.");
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
