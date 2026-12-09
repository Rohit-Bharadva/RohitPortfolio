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

  /* ---------- Footer mini-game: Dino Dash ---------- */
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
      const GROUND_Y = 143;
      const palette = {
        skyTop: "#a9def2",
        skyBottom: "#e1f5fb",
        sun: "#ffd166",
        cloud: "#ffffff",
        cloudShade: "#eaf7fb",
        hillFar: "#a9dcae",
        hillNear: "#78c98a",
        grass: "#43ad69",
        grassLight: "#70d68b",
        soil: "#b98459",
        soilDark: "#9c6e4c",
        dino: "#20a879",
        dinoLight: "#52c99a",
        dinoDark: "#126b58",
        belly: "#b5e7a3",
        spike: "#ff9f43",
        eye: "#173b39",
        cactus: "#23875b",
        cactusLight: "#57bb74",
        bird: "#ef7964",
        birdDark: "#bd514d",
        white: "#ffffff"
      };

      let worldWidth = 900;
      let pixelRatio = 1;
      let gameState = "idle";
      let score = 0;
      let best = 0;
      let distance = 0;
      let speed = 5.0;
      let spawnCooldown = 68;
      let lastFrame = 0;
      let animation = 0;
      let duckHeld = false;
      let obstacles = [];
      let loopActive = false;

      const player = {
        x: 68,
        feet: GROUND_Y,
        velocityY: 0,
        jumping: false,
        ducking: false
      };

      const setPrompt = (message) => { if (prompt) prompt.textContent = message; };
      const setStatus = (message) => { if (statusOutput) statusOutput.textContent = message; };

      function updateReadout() {
        if (scoreOutput) scoreOutput.textContent = String(score).padStart(3, "0");
        if (bestOutput) bestOutput.textContent = String(best).padStart(3, "0");
        if (distanceOutput) distanceOutput.textContent = Math.floor(distance / 10) + " M";
      }

      function rect(x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
      }

      function drawCloud(x, y, scale = 1) {
        const s = scale;
        rect(x + 8*s, y + 5*s, 32*s, 9*s, palette.cloudShade);
        rect(x + 13*s, y + 1*s, 13*s, 10*s, palette.cloud);
        rect(x + 23*s, y - 3*s, 15*s, 14*s, palette.cloud);
        rect(x + 34*s, y + 3*s, 13*s, 8*s, palette.cloud);
        rect(x + 4*s, y + 8*s, 42*s, 6*s, palette.cloud);
      }

      function drawTree(x, base, scale, tone) {
        const s = scale;
        rect(x + 12*s, base - 31*s, 7*s, 31*s, "#a66b48");
        rect(x + 9*s, base - 17*s, 13*s, 4*s, "#89573f");
        rect(x + 2*s, base - 40*s, 27*s, 18*s, tone);
        rect(x + 7*s, base - 49*s, 17*s, 17*s, tone);
        rect(x + 12*s, base - 54*s, 9*s, 9*s, tone);
        rect(x + 5*s, base - 37*s, 8*s, 5*s, "#ffffff");
        rect(x + 18*s, base - 45*s, 5*s, 5*s, "#ffffff");
      }

      function drawBackground() {
        const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
        gradient.addColorStop(0, palette.skyTop);
        gradient.addColorStop(1, palette.skyBottom);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, worldWidth, GAME_HEIGHT);

        // Warm sun and soft pixel clouds.
        ctx.fillStyle = palette.sun;
        ctx.beginPath();
        ctx.arc(worldWidth * 0.78, 37, 17, 0, Math.PI * 2);
        ctx.fill();
        const cloudShift = (distance * 0.22) % 260;
        for (let i = -1; i < Math.ceil(worldWidth / 260) + 2; i++) {
          drawCloud(i * 260 - cloudShift + 34, 30 + (i % 2) * 15, i % 2 ? 0.78 : 1);
        }

        // Rolling hills add depth without distracting from the runner.
        const hillShift = (distance * 0.12) % 210;
        for (let i = -1; i < Math.ceil(worldWidth / 210) + 2; i++) {
          const x = i * 210 - hillShift;
          ctx.fillStyle = palette.hillFar;
          ctx.beginPath();
          ctx.moveTo(x - 30, GROUND_Y);
          ctx.quadraticCurveTo(x + 64, 73, x + 155, GROUND_Y);
          ctx.closePath();
          ctx.fill();
        }
        const nearShift = (distance * 0.2) % 245;
        for (let i = -1; i < Math.ceil(worldWidth / 245) + 2; i++) {
          drawTree(i * 245 - nearShift + 36, GROUND_Y, 0.82, i % 2 ? "#319b68" : "#25895f");
          drawTree(i * 245 - nearShift + 146, GROUND_Y, 0.61, i % 2 ? "#5ab879" : "#43a96d");
        }

        // Bright grassy field with warm earth underneath.
        rect(0, GROUND_Y, worldWidth, GAME_HEIGHT - GROUND_Y, palette.soil);
        rect(0, GROUND_Y, worldWidth, 5, palette.grass);
        rect(0, GROUND_Y + 5, worldWidth, 2, palette.grassLight);
        rect(0, GROUND_Y + 24, worldWidth, 2, palette.soilDark);

        const grassShift = (distance * 1.35) % 38;
        for (let x = -grassShift; x < worldWidth + 30; x += 38) {
          rect(x, GROUND_Y + 10, 3, 4, palette.grassLight);
          rect(x + 13, GROUND_Y + 16, 2, 3, "#e7b978");
          if ((Math.floor((x + grassShift) / 38) % 3) === 0) {
            rect(x + 25, GROUND_Y + 7, 3, 3, "#f7d66a");
          }
        }
      }

      function drawCactus(obstacle) {
        const x = obstacle.x;
        const base = GROUND_Y;
        const h = obstacle.height;
        const w = obstacle.width;
        // Main stalk with small side arms.
        rect(x + w * 0.38, base - h, w * 0.28, h, palette.cactus);
        rect(x + w * 0.3, base - h + 4, w * 0.12, h - 8, palette.cactusLight);
        rect(x + w * 0.12, base - h + h * 0.43, w * 0.28, 5, palette.cactus);
        rect(x + w * 0.12, base - h + h * 0.25, 5, h * 0.22, palette.cactus);
        rect(x + w * 0.58, base - h + h * 0.55, w * 0.28, 5, palette.cactus);
        rect(x + w * 0.78, base - h + h * 0.36, 5, h * 0.22, palette.cactusLight);
        rect(x + w * 0.38, base - h, w * 0.28, 3, "#7cdb91");
        // Tiny flower on taller cacti.
        if (h > 35) {
          rect(x + w * 0.45, base - h - 5, 5, 5, "#ffcf5a");
          rect(x + w * 0.39, base - h - 3, 3, 3, "#ff8c69");
        }
      }

      function drawPterodactyl(obstacle) {
        const x = obstacle.x;
        const y = obstacle.y;
        const flap = Math.sin(animation * 0.22) > 0 ? -1 : 1;
        // Body, beak and tail.
        rect(x + 9, y + 7, 23, 7, palette.bird);
        rect(x + 29, y + 5, 11, 4, palette.birdDark);
        rect(x + 38, y + 6, 8, 2, "#f4a261");
        rect(x + 5, y + 8, 8, 3, palette.birdDark);
        // Flapping wings.
        if (flap < 0) {
          rect(x + 13, y + 1, 15, 7, palette.birdDark);
          rect(x + 17, y - 3, 8, 5, palette.bird);
        } else {
          rect(x + 13, y + 12, 15, 6, palette.birdDark);
          rect(x + 17, y + 16, 8, 3, palette.bird);
        }
        rect(x + 32, y + 6, 2, 2, "#ffffff");
        rect(x + 33, y + 6, 1, 1, palette.birdDark);
      }

      function drawDinosaur() {
        const x = Math.round(player.x);
        const feet = Math.round(player.feet);
        const crouched = player.ducking && !player.jumping;
        const bob = !player.jumping && !crouched ? Math.sin(animation * 0.36) * 1.5 : 0;
        const legSwing = !player.jumping && !crouched ? Math.sin(animation * 0.42) * 4 : 0;
        const top = crouched ? feet - 27 : feet - 42 + bob;

        // Tail and body silhouette.
        rect(x + 1, top + 17, 12, 7, palette.dinoDark);
        rect(x + 5, top + 14, 13, 8, palette.dino);
        rect(x + 12, top + 12, 23, 17, palette.dino);
        rect(x + 15, top + 15, 17, 10, palette.dinoLight);
        rect(x + 17, top + 22, 13, 7, palette.belly);

        // Neck, head and long snout.
        rect(x + 27, top + 5, 9, 19, palette.dino);
        rect(x + 29, top + 2, 16, 13, palette.dino);
        rect(x + 36, top + 9, 13, 7, palette.dinoLight);
        rect(x + 38, top + 14, 10, 3, palette.dinoDark);
        rect(x + 32, top + 4, 3, 3, palette.white);
        rect(x + 33, top + 5, 2, 2, palette.eye);
        rect(x + 43, top + 12, 2, 2, palette.dinoDark);

        // Bright orange back plates.
        rect(x + 12, top + 8, 5, 5, palette.spike);
        rect(x + 18, top + 5, 5, 6, palette.spike);
        rect(x + 24, top + 4, 5, 5, "#ffbd59");

        // Tiny arms.
        rect(x + 31, top + 18, 7, 3, palette.dinoDark);
        rect(x + 36, top + 19, 3, 3, palette.dinoLight);

        // Two animated feet.
        if (crouched) {
          rect(x + 13, feet - 4, 16, 4, palette.dinoDark);
          rect(x + 27, feet - 4, 13, 4, palette.dinoDark);
        } else {
          const leftLegY = Math.max(0, legSwing);
          const rightLegY = Math.max(0, -legSwing);
          rect(x + 16, feet - 13 + leftLegY, 6, 11 - leftLegY, palette.dinoDark);
          rect(x + 13, feet - 3 + leftLegY, 11, 3, palette.dinoDark);
          rect(x + 29, feet - 13 + rightLegY, 6, 11 - rightLegY, palette.dinoDark);
          rect(x + 27, feet - 3 + rightLegY, 11, 3, palette.dinoDark);
        }
        // A small nostril and cheek make the face read clearly at game scale.
        rect(x + 45, top + 10, 2, 2, palette.dinoDark);
      }

      function drawScene() {
        drawBackground();
        obstacles.forEach((obstacle) => {
          if (obstacle.type === "cactus") drawCactus(obstacle);
          else drawPterodactyl(obstacle);
        });
        // A small foreground flower repeats with the field.
        drawDinosaur();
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
        drawScene();
      }

      function resetGame() {
        score = 0;
        distance = 0;
        speed = 5.0;
        spawnCooldown = 68;
        animation = 0;
        duckHeld = false;
        player.feet = GROUND_Y;
        player.velocityY = 0;
        player.jumping = false;
        player.ducking = false;
        obstacles = [];
        if (duckButton) duckButton.classList.remove("is-pressed");
        updateReadout();
      }

      function startGame() {
        const needsLoop = gameState !== "running";
        resetGame();
        gameState = "running";
        lastFrame = 0;
        startButton.textContent = "Restart";
        overlay.classList.add("is-hidden");
        setStatus("Game started. Jump over cacti and duck under flying dinosaurs.");
        if (needsLoop) {
          loopActive = true;
          window.requestAnimationFrame(gameLoop);
        }
        stage.focus({ preventScroll: true });
      }

      function finishGame() {
        gameState = "over";
        loopActive = false;
        duckHeld = false;
        player.ducking = false;
        if (duckButton) duckButton.classList.remove("is-pressed");
        best = Math.max(best, score);
        updateReadout();
        startButton.textContent = "Play again";
        setPrompt("GAME OVER · " + score);
        overlay.classList.remove("is-hidden");
        setStatus("Game over. Your score was " + score + ". Press Play again to restart.");
      }

      function jump() {
        if (gameState !== "running") return;
        if (!player.jumping && player.feet >= GROUND_Y - 1) {
          player.velocityY = -10.2;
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
        if (Math.random() < 0.24 && score > 35) {
          obstacles.push({
            type: "bird",
            x: worldWidth + 28,
            y: GROUND_Y - (Math.random() < 0.5 ? 49 : 61),
            width: 48,
            height: 20
          });
        } else {
          const height = 27 + Math.floor(Math.random() * 20);
          const width = 25 + Math.floor(Math.random() * 9);
          obstacles.push({
            type: "cactus",
            x: worldWidth + 24,
            width,
            height
          });
        }
        spawnCooldown = Math.max(48, 76 + Math.random() * 46 - (speed - 5) * 5);
      }

      function gameLoop(timestamp) {
        if (gameState !== "running") {
          loopActive = false;
          return;
        }
        const delta = lastFrame ? Math.min((timestamp - lastFrame) / 16.67, 2) : 1;
        lastFrame = timestamp;

        distance += speed * delta;
        score = Math.floor(distance / 6);
        speed = Math.min(9.3, 5 + score * 0.012);
        animation += delta;

        if (player.jumping) {
          player.velocityY += 0.58 * delta;
          player.feet += player.velocityY * delta;
          if (player.feet >= GROUND_Y) {
            player.feet = GROUND_Y;
            player.velocityY = 0;
            player.jumping = false;
          }
        }
        player.ducking = duckHeld && !player.jumping;

        spawnCooldown -= delta;
        if (spawnCooldown <= 0) spawnObstacle();

        obstacles.forEach((obstacle) => {
          obstacle.x -= speed * delta * (obstacle.type === "bird" ? 1.08 : 1);
        });
        obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -30);

        const playerHeight = player.ducking ? 25 : 37;
        const playerBox = {
          x: player.x + 8,
          y: player.feet - playerHeight,
          width: 36,
          height: playerHeight - 2
        };

        for (const obstacle of obstacles) {
          const obstacleBox = obstacle.type === "cactus"
            ? {
                x: obstacle.x + 5,
                y: GROUND_Y - obstacle.height + 2,
                width: obstacle.width - 9,
                height: obstacle.height - 2
              }
            : {
                x: obstacle.x + 7,
                y: obstacle.y + 2,
                width: 35,
                height: 15
              };

          if (rectanglesOverlap(playerBox, obstacleBox)) {
            finishGame();
            break;
          }
        }

        updateReadout();
        drawScene();
        if (gameState === "running") window.requestAnimationFrame(gameLoop);
        else loopActive = false;
      }

      startButton.addEventListener("click", startGame);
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
      setStatus("Game ready. Press Start game or tap the game to begin.");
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
